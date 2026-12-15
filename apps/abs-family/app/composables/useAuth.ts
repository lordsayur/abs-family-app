export const useAuth = () => {
  const signedIn = useState('signed-in', () => false)
  return {
    signedIn,
    async refresh() {
      if (hasSupabase()) signedIn.value = !!(await useSupabase().auth.getSession()).data.session
    },
    async signOut() {
      await useSupabase().auth.signOut()
      localStorage.removeItem(FAMILY_STORAGE_KEY) // don't leave the family's data on a device that signed out
      location.assign(`${useRuntimeConfig().app.baseURL}login`)
    },
  }
}
