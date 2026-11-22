import { useState, type FormEvent } from 'react'
import './Landing.css'

const GITHUB_REPO = /^(https?:\/\/)?(www\.)?github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/i

export default function Landing({ onSubmit }: { onSubmit: (repoUrl: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = value.trim()
    if (!GITHUB_REPO.test(text)) {
      setError('That is not a GitHub repo link. Try github.com/owner/repo.')
      return
    }
    setError(null)
    onSubmit(text)
  }

  return (
    <section className="landing">
      <svg className="landing__rings" viewBox="0 0 600 600" aria-hidden="true">
        {[290, 250, 200, 120].map((r) => (
          <circle key={r} cx="300" cy="300" r={r} />
        ))}
        <path d="M300 10 L300 590 M10 300 L590 300" />
      </svg>

      <div className="landing__body">
        <h1 className="landing__title">Dreamwalk</h1>
        <p className="landing__tagline">
          Every abandoned repo has a last wish. Name yours and a sorcerer will walk you through its six possible fates.
        </p>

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
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'repo-error' : undefined}
              onChange={(e) => {
                setValue(e.target.value)
                if (error) setError(null)
              }}
            />
            <button type="submit">Begin the walk</button>
          </div>
          {error && (
            <p id="repo-error" className="landing__error" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    </section>
  )
}
