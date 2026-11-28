import { useEffect, useState, type FormEvent } from 'react'
import './Landing.css'

const GITHUB_REPO = /^(https?:\/\/)?(www\.)?github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/i

interface Props {
  onSubmit: (repoUrl: string) => void
  leaving?: boolean
  /** An error from the backend (e.g. repo not found), shown like a validation error. */
  error?: string | null
}

export default function Landing({ onSubmit, leaving = false, error: serverError = null }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(serverError)

  useEffect(() => {
    if (serverError) setError(serverError)
  }, [serverError])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (leaving) return
    const text = value.trim()
    if (!GITHUB_REPO.test(text)) {
      setError('That is not a GitHub repo link. Try github.com/owner/repo.')
      return
    }
    setError(null)
    onSubmit(text)
  }

  return (
    <section className={`landing${leaving ? ' landing--leaving' : ''}`}>
      <header className="landing__head">
        <p className="landing__eyebrow">A séance for abandoned code</p>
        <h1 className="landing__title">Dreamwalk</h1>
        <p className="landing__tagline">
          Every abandoned repo has a last wish. Name yours and a sorcerer will walk you through its six possible fates.
        </p>
      </header>

      <form className="landing__form" onSubmit={submit} noValidate>
        <label htmlFor="repo" className="landing__label">
          Name the dead
        </label>
        <div className="landing__row">
          <input
            id="repo"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="github.com/owner/repo"
            value={value}
            disabled={leaving}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'repo-error' : undefined}
            onChange={(e) => {
              setValue(e.target.value)
              if (error) setError(null)
            }}
          />
          <button type="submit" disabled={leaving}>
            Begin the walk <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
        {error && (
          <p id="repo-error" className="landing__error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}
