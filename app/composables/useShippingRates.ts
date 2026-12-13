/**
 * Shipping rates, shared by the whole store (a single query). If they fail to
 * load the value is null: the texts just leave out the free shipping amount.
 */
export function useShippingRates() {
  const client = useSupabaseClient()
  return useAsyncData('shipping-rates', () => getShippingRates(client), {
    default: () => null,
    getCachedData: (key, nuxtApp, ctx) =>
      ctx.cause === 'initial' ? nuxtApp.payload.data[key] ?? nuxtApp.static.data[key] : undefined,
  })
}

/** "S/ 500", or null when there is no free shipping. */
export function useFreeShippingFrom() {
  const { data } = useShippingRates()
  return computed(() => data.value?.freeFromCents ? formatPEN(data.value.freeFromCents).replace(/\.00$/, '') : null)
}
