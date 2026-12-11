import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from './StatusStates';

export function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!isAdmin) {
    return (
      <ErrorAlert message="Admin access required. Standard accounts cannot access box-office administration." />
    );
  }
  return children;
}
