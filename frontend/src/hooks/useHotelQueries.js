// frontend/src/hooks/useHotelQueries.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'

const API_BASE = '/api'

export function useRooms(showAll = true) {
  return useQuery({
    queryKey: ['rooms', { showAll }],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/rooms?all=${showAll}`)
      if (!res.ok) throw new Error('Failed to fetch rooms')
      return res.json()
    }
  })
}

export function useBookings() {
  return useQuery({
    queryKey: ['bookings'],
    queryFn: () => api.getBookings()
  })
}

export function useCancelBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (bookingId) => api.cancelBooking(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['rooms'] })
    }
  })
}
