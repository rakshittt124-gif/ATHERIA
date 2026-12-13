import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Meta } from './types';

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: () => api<Meta>('/meta'), staleTime: 5 * 60_000 });
