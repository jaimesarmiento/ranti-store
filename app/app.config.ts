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
      // Hover colors with enough contrast (see main.css)
      compoundVariants: [
        { color: 'primary', variant: 'solid', class: 'hover:bg-primary-hover active:bg-primary-hover' },
        { color: 'error', variant: 'solid', class: 'hover:bg-error-hover active:bg-error-hover' },
        { color: 'primary', variant: ['link', 'soft'], class: 'hover:text-primary-hover active:text-primary-hover' },
      ],
    },
    // Readable also over the hover background
    select: { slots: { placeholder: 'text-muted' } },
    selectMenu: { slots: { placeholder: 'text-muted' } },
  },
})
