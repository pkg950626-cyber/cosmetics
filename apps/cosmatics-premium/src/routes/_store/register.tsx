import { createFileRoute } from '@tanstack/react-router';
import { AuthCard } from '../../components/store/AuthCard';

export const Route = createFileRoute('/_store/register')({ head: () => ({ meta: [{ title: 'Create account — COSMATICS PREMIUM' }] }), component: () => <AuthCard mode="register" /> });
