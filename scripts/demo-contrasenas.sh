#!/usr/bin/env bash
# Demo pública (PLAN.md, paso 11.2; INSTALACION.md, "Demo pública"): cambia la contraseña de las cuentas
# de ejemplo ("sindinails", publicada en el README) por otras al azar y las muestra. Con la dirección del
# túnel, cualquiera podría entrar como administradora con la de ejemplo.
#
# Se ejecuta con la demo en marcha, desde Git Bash en la raíz del proyecto:
#   bash scripts/demo-contrasenas.sh                     # MySQL en el contenedor sindinails-db
#   bash scripts/demo-contrasenas.sh otro-contenedor-db
# Se puede repetir: cada vez da contraseñas nuevas. Solo toca las tres cuentas de ejemplo.
set -euo pipefail

DB="${1:-sindinails-db}"
WEB="${WEB:-http://localhost}"
CUENTAS=(admin@sindinails.local laura@sindinails.local marta@sindinails.local)

contrasena() { openssl rand -base64 24 | tr -d '/+=' | cut -c1-16; }

# BCrypt con coste 10, como el BCryptPasswordEncoder del backend. htpasswd da $2y$, que es el mismo
# algoritmo; se cambia a $2a$, el prefijo que escribe Spring.
cifrar() {
  MSYS_NO_PATHCONV=1 docker run --rm httpd:2.4-alpine htpasswd -nbBC 10 "" "$1" \
    | tr -d ':\r\n' | sed 's/^\$2y\$/$2a$/'
}

entra() {
  curl -s -o /dev/null -w "%{http_code}" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}" "$WEB/api/auth/login"
}

echo "Cuenta                   Contraseña nueva"
for email in "${CUENTAS[@]}"; do
  nueva="$(contrasena)"
  hash="$(cifrar "$nueva")"
  docker exec -i "$DB" sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" 2>/dev/null' \
    <<< "UPDATE usuarios SET password = '$hash' WHERE email = '$email';"
  [ "$(entra "$email" "$nueva")" = 200 ] || { echo "ERROR: $email no entra con la contraseña nueva" >&2; exit 1; }
  printf '%-24s %s\n' "$email" "$nueva"
done

[ "$(entra admin@sindinails.local sindinails)" = 401 ] || { echo "ERROR: la contraseña de ejemplo sigue entrando" >&2; exit 1; }
echo "Comprobado en $WEB: entran con la nueva y la de ejemplo ya no sirve. Guárdalas en un sitio seguro."
