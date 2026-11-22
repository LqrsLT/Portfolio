import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './main.css';
import { ChatProvider } from './chat/ChatProvider';
import Desktop from './Components/Desktop/Desktop';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChatProvider>
      <Desktop />
    </ChatProvider>
  </StrictMode>,
);
