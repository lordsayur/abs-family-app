export const useTheme = () => {
  const theme = useState<'dark' | 'light'>('theme', () => 'dark')
  const apply = (t: 'dark' | 'light') => {
    theme.value = t
    document.documentElement.dataset.theme = t
    localStorage.setItem('theme', t)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#0b1210' : '#f4f8f6')
  }
  onMounted(() => {
    apply(localStorage.getItem('theme') === 'light' ? 'light' : 'dark')
  })
  return { theme, toggle: () => apply(theme.value === 'dark' ? 'light' : 'dark') }
}
