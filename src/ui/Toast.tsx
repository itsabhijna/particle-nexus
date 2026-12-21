/** One short line at the bottom of the stage, for a moment. */
export function Toast({ message }: { message: string | null }) {
  return (
    <div className="toast" role="status" aria-live="polite" hidden={!message}>
      {message}
    </div>
  )
}
