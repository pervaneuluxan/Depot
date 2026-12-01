import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { login as loginRequest, readSession, setSessionHandlers, writeSession } from './api';

const SessionContext = createContext(null);

export function AdminSessionProvider({ children }) {
  const [session, setSession] = useState(readSession);

  const signOut = useCallback(() => {
    writeSession(null);
    setSession(null);
  }, []);

  const signIn = useCallback(async (password) => {
    const { data } = await loginRequest(password);
    writeSession(data);
    setSession(data);
  }, []);

  // Set during render (not in an effect) so pages rendered below can make
  // authorised requests from their own first effects.
  setSessionHandlers(session, signOut);

  // End the session when the token expires while the panel is open.
  useEffect(() => {
    if (!session) return undefined;
    const timer = setTimeout(signOut, Math.max(session.expiresAt - Date.now(), 0));
    return () => clearTimeout(timer);
  }, [session, signOut]);

  const value = useMemo(() => ({ signedIn: Boolean(session), signIn, signOut }), [session, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useAdminSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useAdminSession must be used inside <AdminSessionProvider>');
  return context;
}
