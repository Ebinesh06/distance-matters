import { useQuery } from '@tanstack/react-query'
import { supplierService } from '@/services/supplierService'

export const SUPPLIERS_QUERY_KEY = ['suppliers'] as const

export function useSuppliers() {
  return useQuery({
    queryKey: SUPPLIERS_QUERY_KEY,
    queryFn: async () => {
      const res = await supplierService.list()
      return res.suppliers
    },
  })
}

export function useSupplierPerformanceReport() {
  return useQuery({
    queryKey: [...SUPPLIERS_QUERY_KEY, 'report'],
    queryFn: () => supplierService.list(),
  })
}
