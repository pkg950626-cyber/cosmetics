import { createFileRoute } from '@tanstack/react-router';
import { AuthCard } from '../../components/store/AuthCard';

export const Route = createFileRoute('/_store/login')({ head: () => ({ meta: [{ title: 'Sign in — COSMATICS PREMIUM' }] }), component: () => <AuthCard mode="login" /> });
