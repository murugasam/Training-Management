import { useCallback, useEffect, useRef, useState } from 'react'

interface UseDataOptions<T, TInput> {
  fetchAll: () => Promise<T[]>
  create: (data: TInput) => Promise<T>
  remove: (id: string) => Promise<void>
  onSuccess?: (message: string) => void
  onError?: (message: string) => void
}

export function useData<T, TInput>({
  fetchAll,
  create,
  remove,
  onSuccess,
  onError,
}: UseDataOptions<T, TInput>) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')

  // Keep latest callbacks in refs so inline arrows never cause infinite re-fetch loops
  const onSuccessRef = useRef(onSuccess)
  const onErrorRef = useRef(onError)
  onSuccessRef.current = onSuccess
  onErrorRef.current = onError

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAll()
      setItems(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data'
      onErrorRef.current?.(message)
    } finally {
      setLoading(false)
    }
  }, [fetchAll])

  const createItem = useCallback(async (data: TInput) => {
    setSaving('create')
    try {
      await create(data)
      onSuccessRef.current?.('Item created successfully')
      await loadData()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create item'
      onErrorRef.current?.(message)
    } finally {
      setSaving('')
    }
  }, [create, loadData])

  const deleteItem = useCallback(async (id: string, label: string) => {
    setSaving(`del-${id}`)
    try {
      await remove(id)
      onSuccessRef.current?.(`"${label}" deleted successfully`)
      await loadData()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete item'
      onErrorRef.current?.(message)
    } finally {
      setSaving('')
    }
  }, [remove, loadData])

  useEffect(() => {
    void loadData()
  }, [loadData])

  return {
    items,
    loading,
    saving,
    loadData,
    createItem,
    deleteItem,
  }
}
