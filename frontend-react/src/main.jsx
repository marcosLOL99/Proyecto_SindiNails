import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext.jsx';
import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/mulish';
import './index.css';
import router from './router/AppRouter.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Las animaciones de framer-motion respetan "reducir movimiento" del sistema (el CSS lo hace en index.css). */}
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
)
