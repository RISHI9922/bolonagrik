export function AudioPlayer({ uri, label }: { uri: string; label: string }) {
  return <audio controls src={uri} aria-label={label} style={{ width: '100%' }} />;
}
