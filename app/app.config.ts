export default defineAppConfig({
  ui: {
    colors: {
      primary: 'blue',
      neutral: 'slate',
    },
    button: {
      slots: {
        base: 'font-semibold',
      },
    },
    // Readable also over the hover background
    select: { slots: { placeholder: 'text-muted' } },
    selectMenu: { slots: { placeholder: 'text-muted' } },
  },
})
