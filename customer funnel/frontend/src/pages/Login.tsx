import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import LoginForm from "../components/LoginForm";

export default function LoginPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const user = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (token || user) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}
