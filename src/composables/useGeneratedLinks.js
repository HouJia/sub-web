export function useGeneratedLinks() {
  return {
    longUrl: '',
    setLongUrl(value) {
      this.longUrl = value
    }
  }
}
