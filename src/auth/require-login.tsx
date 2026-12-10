import React from 'react';

import Login from '@/pages/Login';

import { useSession } from './use-session';

/** Shows the login until a clinician is signed in, then the page. */
export const RequireLogin: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  useSession() ? <>{children}</> : <Login />;
