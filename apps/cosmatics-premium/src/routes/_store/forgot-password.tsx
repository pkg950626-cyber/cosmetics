import { createFileRoute } from '@tanstack/react-router';
import { AuthCard } from '../../components/store/AuthCard';

export const Route = createFileRoute('/_store/forgot-password')({ head: () => ({ meta: [{ title: 'Account access — COSMATICS PREMIUM' }] }), component: () => <AuthCard mode="forgot" /> });
