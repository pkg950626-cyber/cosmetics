import { z } from 'zod';
export const shopSearchSchema = z.object({
  q: z.string().optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'rating', 'popular', 'name']).optional(),
  brands: z.array(z.string()).optional(),
  min: z.number().optional(), max: z.number().optional(), rating: z.number().optional(),
  stock: z.boolean().optional(), sub: z.string().optional(),
});
