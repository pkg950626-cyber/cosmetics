import { queryOptions } from '@tanstack/react-query';
import { adminMe } from './admin.functions';
export const adminMeQuery = queryOptions({ queryKey: ['profiles', 'adminMe'], queryFn: () => adminMe() });
