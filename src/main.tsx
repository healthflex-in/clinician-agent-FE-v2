
import './index.css'
import './styles/globalStyles.css'

import App from './App'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from './styles/theme-provider'
import { captureHandoffFromUrl } from './auth/handoff'

// A link from the dashboard carries its signed token after the "#": keep it, and take it off the address.
captureHandoffFromUrl();

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
