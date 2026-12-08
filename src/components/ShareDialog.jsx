import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import Icon from './Icons'
import { prepareShare } from '../lib/share'

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }
}

export default function ShareDialog({ open, onClose, trip, prefs, onToast }) {
  const [locationOnly, setLocationOnly] = useState(false)
  const [includeTrack, setIncludeTrack] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setCopied(false)
    setIncludeTrack(false)
    setLocationOnly(false)
  }, [open])

  useEffect(() => {
    if (!open || !trip.location) return undefined
    let cancelled = false
    setBusy(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const result = await prepareShare(trip, {
          includeTrack,
          locationOnly,
          settings: prefs
        })
        if (!cancelled) {
          setUrl(result.url)
          setBusy(false)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not create a share link.')
          setBusy(false)
        }
      }
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, trip, prefs, includeTrack, locationOnly])

  const onCopy = async () => {
    if (!url) return
    const ok = await copyText(url)
    setCopied(ok)
    onToast(ok ? 'Link copied to clipboard' : 'Copy failed — select the link and copy it manually', ok ? 'success' : 'error')
  }

  const onNativeShare = async () => {
    if (!url) return
    try {
      await navigator.share({
        title: trip.name || 'Chasing the Sun trip',
        text: 'A sunrise/sunset plan made with Chasing the Sun',
        url
      })
    } catch (err) {
      if (err?.name !== 'AbortError') onCopy()
    }
  }

  const tooLong = url.length > 6000

  return (
    <Modal open={open} onClose={onClose} title="Share this trip">
      {!trip.location ? (
        <div className="empty-block">
          <p>Add a start point before sharing — there is nothing to send yet.</p>
        </div>
      ) : (
        <>
          <p className="modal-intro">
            The trip travels inside the link itself. It is never uploaded or stored on a server,
            and it is only readable by someone you send it to.
          </p>

          <div className="check-list">
            <label className="check">
              <input
                type="checkbox"
                checked={locationOnly}
                onChange={(e) => setLocationOnly(e.target.checked)}
              />
              <span>
                <strong>Location only</strong>
                <small>Just the start point, date and sun event — no stops or trail.</small>
              </span>
            </label>
            {!locationOnly && trip.track?.length > 0 && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={includeTrack}
                  onChange={(e) => setIncludeTrack(e.target.checked)}
                />
                <span>
                  <strong>Include recorded trail</strong>
                  <small>{trip.track.length} GPS points — makes the link much longer.</small>
                </span>
              </label>
            )}
          </div>

          <div className="share-url">
            <input
              ref={inputRef}
              type="text"
              readOnly
              value={busy ? 'Building link…' : url}
              onFocus={(e) => e.target.select()}
              aria-label="Share link"
            />
            <button className="btn btn--accent" onClick={onCopy} disabled={!url || busy}>
              <Icon name={copied ? 'check' : 'share'} size={16} />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          {error && <p className="field-error">{error}</p>}
          {tooLong && (
            <div className="notice notice--warm">
              <Icon name="info" size={16} />
              <p>
                This link is very long and may not work in every app. Try sharing it without the
                recorded trail.
              </p>
            </div>
          )}

          <div className="row row--between">
            <span className="muted small">
              {url ? `${Math.ceil(url.length / 1024)} KB link` : ' '}
            </span>
            {typeof navigator !== 'undefined' && navigator.share && (
              <button className="btn btn--soft btn--small" onClick={onNativeShare} disabled={!url || busy}>
                <Icon name="share" size={15} /> Share…
              </button>
            )}
          </div>

          <p className="hint">
            Map tiles and place search are requested from OpenStreetMap when the link is opened.
          </p>
        </>
      )}
    </Modal>
  )
}
