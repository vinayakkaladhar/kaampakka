import { useEffect, useRef, useState } from 'react'
import {
  Mic, Square, Volume2, FileText, CheckCircle2, AlertCircle,
  RotateCcw, ShieldCheck, Users, PlusCircle, MessageCircle, History, Download
} from 'lucide-react'

const money = value => Number(value || 0).toLocaleString('en-IN')

function FeatureCarousel() {
  const features = [[Mic,'Speak naturally','Voice to agreement'],[Users,'Agree together','Mutual confirmation'],[PlusCircle,'Manage extra work','Negotiate changes'],[MessageCircle,'Stay informed','Decision updates'],[History,'Track changes','Recorded history'],[ShieldCheck,'Dispute Replay','Review what was agreed']];
  const viewport = useRef(null);
  const first = useRef(null);
  const interacting = useRef(false);
  const touching = useRef(false);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame, last = 0, position = 0;
    const tick = now => {
      const el = viewport.current;
      const width = first.current?.getBoundingClientRect().width || 0;
      if (el && width && !touching.current && !motion.matches && !interacting.current) {
        if (Math.abs(el.scrollLeft - position) > 2) position = el.scrollLeft;
        position = (position + Math.min(now - (last || now), 50) * 0.025) % width;
        el.scrollLeft = position;
      } else if (el) position = el.scrollLeft;
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <section className="feature-carousel">
    <div className="feature-grid" ref={viewport} tabIndex={0} role="region" aria-label="KaamPakka features, scroll horizontally" onMouseEnter={() => { interacting.current = true }} onMouseLeave={() => { interacting.current = false }} onFocus={() => { interacting.current = true }} onBlur={() => { interacting.current = false }} onTouchStart={() => { touching.current = true }} onTouchEnd={() => { touching.current = false }} onTouchCancel={() => { touching.current = false }}>
      {[0,1,2].map(copy => <div className="feature-track" key={copy} ref={copy === 0 ? first : undefined} aria-hidden={copy !== 0 ? true : undefined}>{features.map(([Icon,title,detail]) => <div className="feature-tile" key={title}><Icon size={21}/><strong>{title}</strong><span>{detail}</span></div>)}</div>)}
    </div>
  </section>;
}

export default function App() {
  const [activeRole, setActiveRole] = useState('')
  const [selectedRole, setSelectedRole] = useState('worker')
  const [pin, setPin] = useState('')
  const [loginError, setLoginError] = useState('')
  const [transcript, setTranscript] = useState('')
  const [voiceMode, setVoiceMode] = useState("en")
  const recognitionRef = useRef(null)
  const busyRef = useRef(false)
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [recordPurpose, setRecordPurpose] = useState('job')
  const [agreement, setAgreement] = useState(null)
  const [exportInfo, setExportInfo] = useState(null)
  const [replayHistory, setReplayHistory] = useState([])
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmationMessage, setConfirmationMessage] = useState('')
  const [workerConfirmed, setWorkerConfirmed] = useState(false)
  const [customerApproved, setCustomerApproved] = useState(false)
  const [lastConfirmation, setLastConfirmation] = useState('')
  const [changeTranscript, setChangeTranscript] = useState('')
  const [changeHistory, setChangeHistory] = useState([])
  const [notifications, setNotifications] = useState([])
  const [changeMessage, setChangeMessage] = useState('')
  const [disputeQuestion, setDisputeQuestion] = useState('')
  const [disputeAnswer, setDisputeAnswer] = useState('')
  const [disputeLoading, setDisputeLoading] = useState(false)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const purposeRef = useRef('job')

  const pendingChange = changeHistory.find(item => item.status === 'pending')
  const approvedChanges = changeHistory.filter(item => item.status === 'approved')
  const approvedAdditionalTotal = approvedChanges.reduce((sum, item) => sum + Number(item.additional_cost || 0), 0)
  const finalTotal = Number(agreement?.total_cost || 0) + approvedAdditionalTotal

  const addNotification = (type, message) => {
    setNotifications(prev => [{ id: `${Date.now()}-${Math.random()}`, type, message, role: activeRole, timestamp: new Date().toISOString(), time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }, ...prev])
  }

  const handleSpeech = (spokenText, purpose) => {
          const purposeNow = purpose
          if (purposeNow === 'job') {
            setTranscript(spokenText)
          } else if (purposeNow === 'change') {
            setChangeTranscript(spokenText)
          } else if (purposeNow === 'dispute') {
            setDisputeQuestion(spokenText)
          } else if (purposeNow === 'change-customer') {
            setLastConfirmation(spokenText)
            const discussion = /\b(i want to discuss|i'd like to discuss|can we discuss|let's discuss|let us discuss|need to discuss|please discuss|talk about this|can you explain|please explain|i need clarification|i have a concern|i am not sure|i'm not sure|i have a question)\b/i.test(spokenText) || /பேச வேண்டும்|விவாதிக்க|விளக்கம்/.test(spokenText)
            const negative = /\b(no|not|don't|do not|cannot|can't|disagree|reject|decline)\b/i.test(spokenText) || /இல்லை|வேண்டாம்|மறுக்கிறேன்|ஒப்புக்கொள்ளவில்லை|ஏற்கவில்லை|அங்கீகரிக்கவில்லை/.test(spokenText)
            const affirmative = !negative && !discussion && /\b(yes|yeah|yep|i approve|approve this change|approved|go ahead|accept)\b/i.test(spokenText)
            const tamilApproval = !negative && !discussion && /^(இந்த மாற்றத்தை )?(ஏற்கிறேன்|ஒப்புக்கொள்கிறேன்|அங்கீகரிக்கிறேன்)[.!。 ]*$/.test(spokenText.trim())
            if (!pendingChange) {
              setChangeMessage('There is no pending change request to decide on.')
            } else if (discussion) {
              setChangeHistory(prev => prev.map(item => item.id === pendingChange.id ? { ...item, status: 'discussion', customer_response: spokenText, decided_at: new Date().toISOString() } : item))
              setChangeMessage('Discussion requested. The worker can review your reason and submit a revised proposal.')
              addNotification('discussion', `Customer requested discussion on “${pendingChange.work_description}”: ${spokenText}`)
              speak('Discussion request recorded. The worker can review your reason and submit a revised proposal.')
            } else if (negative) {
              setChangeHistory(prev => prev.map(item => item.id === pendingChange.id ? { ...item, status: 'rejected', customer_response: spokenText, decided_at: new Date().toISOString() } : item))
              setChangeMessage('The customer rejected this change. No extra charge was added; the existing agreement total is unchanged.')
              addNotification('rejected', `Customer rejected “${pendingChange.work_description}”. No extra charge was added.`)
              speak('Change request rejected. The existing agreement total remains unchanged.')
            } else if (affirmative || tamilApproval) {
              setChangeHistory(prev => prev.map(item => item.id === pendingChange.id ? { ...item, status: 'approved', customer_response: spokenText, decided_at: new Date().toISOString() } : item))
              setChangeMessage('Customer approval recorded. The approved additional cost has been added to the agreement total.')
              addNotification('approved', `Customer approved “${pendingChange.work_description}” (+₹${money(pendingChange.additional_cost)}). The current total is ₹${money(finalTotal + Number(pendingChange.additional_cost || 0))}.`)
              speak('Additional work approved. The agreement total has been updated.')
            } else {
              setChangeMessage(`We heard: “${spokenText}”. Please say “I approve this change”, “I reject this change”, or “I want to discuss this change”.`)
            }
          } else {
            setLastConfirmation(spokenText)
            const negative = /\b(no|not|don't|do not|cannot|can't|disagree|reject)\b/i.test(spokenText) || /இல்லை|வேண்டாம்|மறுக்கிறேன்|ஒப்புக்கொள்ளவில்லை|ஏற்கவில்லை|அங்கீகரிக்கவில்லை/.test(spokenText)
            const affirmative = !negative && /\b(yes|yeah|yep|i confirm|confirmed|i agree|i approve|approve this|approved|looks good|go ahead)\b/i.test(spokenText)
            if (!affirmative && !(!negative && /^(நான் )?(உறுதிப்படுத்துகிறேன்|ஒப்புக்கொள்கிறேன்|ஏற்கிறேன்)[.!。 ]*$/.test(spokenText.trim()))) {
              setConfirmationMessage(`We heard: “${spokenText}”. Please clearly say “I confirm” or “I approve this agreement” to record your approval.`)
            } else if (purposeNow === 'worker') {
              setWorkerConfirmed(true)
              setConfirmationMessage(`Worker confirmation recorded: “${spokenText}”. The agreement is now ready for customer approval.`)
              addNotification('confirmed', `Worker confirmed the original agreement: ${spokenText}`)
              speak('Worker confirmation recorded. The customer can now review and approve the agreement.')
            } else if (purposeNow === 'customer') {
              setCustomerApproved(true)
              setConfirmationMessage(`Customer approval recorded: “${spokenText}”. Both parties have confirmed this draft agreement.`)
              addNotification('approved', `Customer approved the original agreement: ${spokenText}`)
              speak('Customer approval recorded. Both parties have confirmed this draft agreement.')
            }
          }
  }

  const startRecording = async (purpose = 'job') => {
    if (busyRef.current) return
    setError('')
    setConfirmationMessage('')
    purposeRef.current = purpose
    setRecordPurpose(purpose)
    if (purpose === 'job') {
      setTranscript('')
      setAgreement(null)
      setWorkerConfirmed(false)
      setCustomerApproved(false)
      setChangeHistory([])
      setNotifications([])
      setDisputeAnswer('')
    } else if (purpose === 'change') {
      setChangeTranscript('')
      setChangeMessage('')
    } else if (purpose === 'dispute') {
      setDisputeQuestion('')
      setDisputeAnswer('')
    }

    if (voiceMode === 'en') {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Recognition) { setError('Browser speech recognition is unavailable. Use Chrome or type instead. No paid fallback was started.'); return }
      const recognition = new Recognition()
      recognition.lang = 'en-IN'
      recognition.continuous = true
      recognition.interimResults = false
      let failed = false
      let results = []
      recognition.onresult = event => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) results[i] = event.results[i][0].transcript
        }
      }
      recognition.onerror = event => { failed = true; setError(`Browser speech recognition failed (${event.error}). No Whisper call was made. Try again or type instead.`) }
      recognition.onend = () => {
        recognitionRef.current = null
        busyRef.current = false
        setRecording(false)
        const text = results.join(' ').trim()
        if (!failed && text) handleSpeech(text, purpose)
        else if (!failed) setError('No speech detected. Please try again.')
      }
      try { recognitionRef.current = recognition; busyRef.current = true; recognition.start(); setRecording(true) }
      catch { recognitionRef.current = null; busyRef.current = false; setError('Could not start browser recognition. No paid fallback was started.') }
      return
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Audio recording is not supported in this browser. Please use Chrome or type the description instead.')
      return
    }

    busyRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => window.MediaRecorder.isTypeSupported(type))
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        setRecording(false)
        setTranscribing(true)
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          if (!blob.size) throw new Error('No audio was captured. Please try recording again.')
          const extension = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm'
          const formData = new FormData()
          formData.append('language', voiceMode)
          formData.append('audio', blob, `kaampakka-recording.${extension}`)
          const response = await fetch('/api/transcribe', { method: 'POST', body: formData })
          const data = await response.json()
          if (!response.ok) throw new Error(data.detail || 'Transcription failed.')
          const spokenText = (data.text || '').trim()
          if (!spokenText) throw new Error('No speech was detected. Please try again.')

          handleSpeech(spokenText, purpose)
        } catch (err) {
          setError(err.message || 'Could not transcribe the recording.')
        } finally {
          stream.getTracks().forEach(track => track.stop())
          busyRef.current = false
          setTranscribing(false)
        }
      }
      recorder.onerror = () => {
        busyRef.current = false
        stream.getTracks().forEach(track => track.stop())
        setRecording(false)
        setError('Recording failed. Please try again or type the description.')
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch (err) {
      busyRef.current = false
      setError(err.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow microphone access and try again.'
        : 'Could not access the microphone. Check your browser permissions and try again.')
    }
  }

  const stopRecording = () => {
    if (recognitionRef.current) { recognitionRef.current.stop(); return }
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  const generateAgreement = async () => {
    if (transcript.trim().length < 5) {
      setError('Please speak or type a little more about the job.')
      return
    }
    setLoading(true)
    setError('')
    setConfirmationMessage('')
    try {
      const response = await fetch('/api/agreement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, language: voiceMode === 'en' ? 'English' : 'Auto-detect' })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Agreement generation failed')
      setAgreement(data)
      setExportInfo({id: `KP-${Date.now()}`, created_at: new Date().toISOString(), transcript})
      setReplayHistory([])
      setExportError('')
      setWorkerConfirmed(false)
      setCustomerApproved(false)
      setChangeHistory([])
      setNotifications([])
      setDisputeAnswer('')
      speak(`The estimated total is ${data.total_cost} rupees. Please review the agreement on the screen.`)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const createChangeRequest = async () => {
    if (pendingChange) {
      setChangeMessage('A change request is already waiting for the customer. Please wait for their decision before submitting another one.')
      return
    }
    if (!agreement || !changeTranscript.trim()) {
      setChangeMessage('Please describe the additional work first.')
      return
    }
    setLoading(true)
    setChangeMessage('')
    try {
      const response = await fetch('/api/change-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: changeTranscript, original_agreement: agreement })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not create change request.')
      if (data.additional_cost === null || data.additional_cost === undefined) {
        setChangeMessage(`We understood: ${data.work_description}. ${data.questions_or_uncertainties?.join(' ') || 'Please clarify the additional cost before submitting this change.'}`)
        return
      }
      const previousDecision = [...changeHistory].reverse().find(change => ['discussion', 'rejected'].includes(change.status))
      const item = {
        id: `${Date.now()}`,
        created_at: new Date().toISOString(),
        revised_from: previousDecision?.id || null,
        work_description: data.work_description,
        reason: data.reason,
        additional_cost: Number(data.additional_cost),
        status: 'pending',
        worker_statement: changeTranscript,
        questions_or_uncertainties: data.questions_or_uncertainties || []
      }
      setChangeHistory(prev => [...prev, item])
      setChangeTranscript('')
      setChangeMessage(item.revised_from ? 'Revised proposal submitted. The customer can review it and approve, reject or request discussion.' : 'Change request created. The customer can review it and approve, reject or request discussion.')
      addNotification('pending', `${item.revised_from ? 'Worker submitted a revised proposal' : 'Worker proposed additional work'}: “${item.work_description}” (+₹${money(item.additional_cost)}). Waiting for customer decision.`)
      speak(`${item.revised_from ? 'Revised proposal' : 'Additional work'} submitted: ${item.work_description}. Additional cost ${item.additional_cost} rupees. Waiting for customer decision.`)
    } catch (err) {
      setChangeMessage(err.message || 'Could not create change request.')
    } finally {
      setLoading(false)
    }
  }

  const askDisputeReplay = async () => {
    if (!disputeQuestion.trim()) return
    setDisputeLoading(true)
    setDisputeAnswer('')
    try {
      const response = await fetch('/api/dispute-replay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_agreement: agreement,
          change_history: changeHistory,
          question: disputeQuestion
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Dispute Replay could not answer.')
      setDisputeAnswer(data.answer)
      setReplayHistory(prev => [...prev, {question: disputeQuestion, answer: data.answer, role: activeRole, timestamp: new Date().toISOString()}])
      speak(data.answer)
    } catch (err) {
      setDisputeAnswer(err.message || 'Dispute Replay could not answer.')
    } finally {
      setDisputeLoading(false)
    }
  }

  const downloadAgreement = async () => {
    if (!agreement || exporting) return
    setExporting(true)
    setExportError('')
    try {
      const response = await fetch('/api/agreement-pdf', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({agreement, info: exportInfo, worker_confirmed: workerConfirmed, customer_approved: customerApproved, changes: changeHistory, events: notifications, replays: replayHistory})})
      if (!response.ok) throw new Error('Could not generate PDF. Please try again.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `${/^KP-[A-Za-z0-9_-]+$/.test(exportInfo?.id || '') ? exportInfo.id : 'KP-record'}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (err) { setExportError(err.message) }
    finally { setExporting(false) }
  }

  const speak = (text) => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-IN'
    window.speechSynthesis.speak(utterance)
  }

  const reset = () => {
    setTranscript('')
    setAgreement(null)
    setError('')
    setConfirmationMessage('')
    setLastConfirmation('')
    setWorkerConfirmed(false)
    setCustomerApproved(false)
    setChangeTranscript('')
    setChangeHistory([])
    setNotifications([])
    setChangeMessage('')
    setDisputeQuestion('')
    setDisputeAnswer('')
  }

  const login = (event) => {
    event.preventDefault()
    const roleLabel = selectedRole === 'worker' ? 'Worker' : 'Customer'
    if (!pin) {
      setLoginError(`Enter the 4-digit ${roleLabel} PIN to continue.`)
      return
    }
    if (pin.length !== 4) {
      setLoginError(`The ${roleLabel} PIN must contain exactly 4 digits.`)
      return
    }

    const expectedPin = selectedRole === 'worker' ? '2468' : '1357'
    if (pin === expectedPin) {
      setActiveRole(selectedRole)
      setPin('')
      setLoginError('')
    } else {
      setLoginError(`That PIN is incorrect for the ${roleLabel} account. Check the 4-digit PIN and try again.`)
    }
  }

  const logout = () => {
    setActiveRole('')
    setPin('')
    setLoginError('')
    setError('')
    setConfirmationMessage('')
  }

  const confirmationPanel = (role, title, description) => {
    if (role !== activeRole) return null
    const confirmed = role === 'worker' ? workerConfirmed : customerApproved
    if (role === 'customer' && !workerConfirmed) return null
    return (
      <div className={`approval-step ${confirmed ? 'approved' : ''}`}>
        <div className="approval-copy">
          <div className="approval-icon">{confirmed ? <CheckCircle2 size={19}/> : <ShieldCheck size={19}/>}</div>
          <div><strong>{title}</strong><span>{confirmed ? 'Confirmation recorded' : description}</span></div>
        </div>
        {!confirmed && <button className="confirm-button" onClick={() => recording ? stopRecording() : startRecording(role)} disabled={transcribing || loading}>
          {recording && recordPurpose === role ? <><Square size={16} fill="currentColor"/> Stop & confirm</> : <><Mic size={16}/> {role === 'worker' ? 'Worker: speak confirmation' : 'Customer: speak approval'}</>}
        </button>}
      </div>
    )
  }

  if (!activeRole) {
    return (
      <main className="shell login-shell">
        <header className="topbar">
          <div className="brand-mark"><img src="/logo.svg" alt="KaamPakka logo"/></div>
          <div><div className="brand">Kaam<span>Pakka</span></div><div className="tagline">Agreements made clear</div></div>
          <span className="eyebrow welcome-header-label">VOICE-FIRST JOB AGREEMENTS</span>
        </header>
      <section className="hero welcome-hero">
        <h1>Just speak. <em>We'll make it clear.</em></h1>
        <p>Speak in your own language to create and confirm agreements on work, costs and timelines.<br/>Negotiate changes, track decisions, resolve disagreements and download your agreement.</p>
      </section>
        <FeatureCarousel />
        <section className="login-card">
          <span className="eyebrow">WELCOME TO KaamPakka</span>
          <h1>Who are you<br/><em>logging in as?</em></h1>
          <p>Choose your role and enter the demo PIN to continue.</p>
          <div className="role-options">
            <button type="button" className={selectedRole === 'worker' ? 'role-option selected' : 'role-option'} onClick={() => { setSelectedRole('worker'); setPin(''); setLoginError('') }}><strong>Worker</strong><span>Create and confirm job agreements</span></button>
            <button type="button" className={selectedRole === 'customer' ? 'role-option selected' : 'role-option'} onClick={() => { setSelectedRole('customer'); setPin(''); setLoginError('') }}><strong>Customer</strong><span>Review and approve agreements</span></button>
          </div>
          <form onSubmit={login}>
            <label className="field-label" htmlFor="demo-pin">{selectedRole === 'worker' ? 'Worker PIN' : 'Customer PIN'}</label>
            <input id="demo-pin" className="pin-input" type="password" inputMode="numeric" maxLength={4} value={pin} onChange={e => { setPin(e.target.value.replace(/\D/g, '').slice(0, 4)); setLoginError('') }} placeholder="Enter 4-digit PIN" autoComplete="off"/>
            {loginError && <div className="error" role="alert" aria-live="polite"><AlertCircle size={17}/><span>{loginError}</span></div>}
            <button className="primary-button" type="submit">Continue <span>→</span></button>
          </form>
          <p className="demo-hint">Demo PINs: Worker <strong>2468</strong> · Customer <strong>1357</strong></p>
        </section>
        <footer className="site-footer home-footer"><div>Built for people who work with their hands — and speak from experience.</div><div className="footer-meta"><span>© 2026 KAAMPAKKA</span><span className="built-in-india">Built in India 🇮🇳</span></div></footer>
      </main>
    )
  }

  return (
    <main className="shell role-shell">
      <header className="topbar">
        <div className="brand-mark"><img src="/logo.svg" alt="KaamPakka logo"/></div>
        <div><div className="brand">Kaam<span>Pakka</span></div><div className="tagline">Agreements made clear</div></div>
        <div className="language"><span>{activeRole === 'worker' ? 'Worker view' : 'Customer view'}</span><button className="logout-button" onClick={logout}>Switch role</button></div>
      </header>

      <section className="voice-choice" aria-label="Voice transcription method">
        <strong>Choose your speaking language</strong>
        <select value={voiceMode} disabled={recording || transcribing} onChange={e => setVoiceMode(e.target.value)}><option value="en">English (Browser)</option><option value="auto" disabled>Other languages (Whisper — disabled for public demo)</option></select>
        <small>{voiceMode === 'en' ? 'Browser support varies. Other languages can be entered manually. No automatic paid fallback.' : 'Audio is sent to OpenAI for paid transcription. Agreement AI calls are charged separately.'}</small>
      </section>

      {activeRole === 'worker' && <section className="workspace">
        <div className="section-head">
          <div><span className="step">STEP 01</span><h2>Tell us about the job</h2></div>
          <span className="live-pill"><span/> Voice input</span>
        </div>
        <div className={`mic-panel ${recording && recordPurpose === 'job' ? 'recording' : ''}`}>
          <button className="mic-button" onClick={recording ? stopRecording : () => startRecording('job')} disabled={transcribing} aria-label={recording ? 'Stop recording' : 'Start recording'}>
            {recording && recordPurpose === 'job' ? <Square size={25} fill="currentColor"/> : <Mic size={29}/>}
          </button>
          <strong>{recording && recordPurpose === 'job' ? 'Recording…' : transcribing && recordPurpose === 'job' ? 'Transcribing…' : 'Tap to speak'}</strong>
          <span>{recording && recordPurpose === 'job' ? 'Tap the button when you are done' : voiceMode === 'en' ? 'Speak naturally in English' : 'Speak in any supported language'}</span>
        </div>
        <label className="field-label" htmlFor="transcript">What we heard <span>· You can edit the transcript</span></label>
        <textarea id="transcript" value={transcript} onChange={e => setTranscript(e.target.value)} placeholder="Your spoken words will appear here. You can also type a description as a fallback…" rows="3"/>
        {error && <div className="error"><AlertCircle size={17}/>{error}</div>}
        <button className="primary-button" onClick={generateAgreement} disabled={loading || transcribing || transcript.trim().length < 5}>
          {loading ? 'Creating your agreement…' : <><FileText size={18}/> Create agreement <span>→</span></>}
        </button>
      </section>}

      {activeRole === 'customer' && !agreement && <section className="workspace waiting-card"><span className="step">CUSTOMER VIEW</span><h2>No agreement to review yet</h2><p>Ask the worker to create an agreement first. Then switch back to the customer view using your PIN.</p></section>}

      {agreement && <section className="agreement-card">
        <div className="agreement-heading">
          <div><span className="step">ORIGINAL AGREEMENT</span><h2>{agreement.job_title}</h2></div>
          <span className={`draft-badge ${customerApproved ? 'final-badge' : workerConfirmed ? 'worker-badge' : ''}`}>{customerApproved ? 'Both parties confirmed' : workerConfirmed ? 'Pending customer approval' : 'Ready to review'}</span>
        </div>
        {notifications.length > 0 && <section className="notification-panel" aria-live="polite">
          <div className="notification-heading"><div><span className="step">SHARED UPDATES</span><h3>Notifications</h3></div><span>{notifications.length} update{notifications.length === 1 ? '' : 's'}</span></div>
          {notifications.map(item => <div className={`notification-item ${item.type}`} key={item.id}>
            <span className="notification-dot" aria-hidden="true" />
            <div><strong>{item.message}</strong><small>{item.time}</small></div>
          </div>)}
        </section>}
        <p className="description">{agreement.work_description}</p>
        <div className="cost-list">
          <div><span>Labour</span><strong>₹{money(agreement.labour_cost)}</strong></div>
          <div><span>Materials</span><strong>₹{money(agreement.material_cost)}</strong></div>
          {agreement.other_cost > 0 && <div><span>Other costs</span><strong>₹{money(agreement.other_cost)}</strong></div>}
        </div>
        <div className="total-row"><span>Original agreed total</span><strong>₹{money(agreement.total_cost)}</strong></div>
        {approvedChanges.length > 0 && <div className="change-costs">
          <strong>Approved additional work</strong>
          {approvedChanges.map(item => <div className="change-cost-row" key={item.id}><span>{item.work_description}</span><strong>+₹{money(item.additional_cost)}</strong></div>)}
        </div>}
        <div className="total-row final-total"><span>Current agreement total</span><strong>₹{money(finalTotal)}</strong></div>
        <div className="timeline"><span>Expected completion</span><strong>{agreement.completion_timeline}</strong></div>
        {agreement.questions_or_uncertainties?.length > 0 && <div className="uncertainties"><AlertCircle size={16}/><div><strong>Please confirm</strong>{agreement.questions_or_uncertainties.map((q, i) => <p key={i}>{q}</p>)}</div></div>}
        <div className="agreement-actions">
          <button className="secondary-button" onClick={downloadAgreement} disabled={exporting}><Download size={17}/> {exporting ? 'Preparing PDF…' : 'Download Agreement (PDF)'}</button>
          <button className="secondary-button" onClick={() => speak(`The job is ${agreement.job_title}. ${agreement.work_description}. Original total ${agreement.total_cost} rupees. Approved additional work ${approvedAdditionalTotal} rupees. Current total ${finalTotal} rupees. Completion: ${agreement.completion_timeline}.`)}><Volume2 size={17}/> Read aloud</button>
          {activeRole === 'worker' && <button className="secondary-button" onClick={reset}><RotateCcw size={17}/> Start over</button>}
        </div>

        {exportError && <p role="alert">{exportError}</p>}
        <div className="approval-area">
          <div className="approval-heading"><Users size={18}/><div><strong>Confirm this agreement</strong><span>Each person must speak their own confirmation.</span></div></div>
          {activeRole === 'worker' && confirmationPanel('worker', 'Worker confirmation', 'Review the details, then say “I confirm”.')}
          {activeRole === 'customer' && !workerConfirmed && <div className="waiting-note">Waiting for the worker to confirm this agreement.</div>}
          {activeRole === 'customer' && confirmationPanel('customer', 'Customer approval', 'Review the details, then say “I approve this agreement”.')}
          {confirmationMessage && <div className={`confirmation-message ${customerApproved ? 'success-message' : ''}`}><CheckCircle2 size={16}/><span>{confirmationMessage}</span></div>}
          {lastConfirmation && <p className="heard-confirmation">Last confirmation heard: “{lastConfirmation}”</p>}
          {customerApproved && <div className="final-notice"><CheckCircle2 size={18}/> Both parties have confirmed the original agreement. It is ready to proceed.</div>}
        </div>

        {customerApproved && activeRole === 'worker' && <section className="feature-panel">
          <div className="feature-title"><PlusCircle size={19}/><div><span className="step">STEP 02</span><h3>Add or revise work</h3></div></div>
          <p>Describe new or revised work by voice. Every proposal stays pending until the customer approves it.</p>
          <div className={`mic-panel compact-mic ${recording && recordPurpose === 'change' ? 'recording' : ''}`}>
            <button className="mic-button" onClick={recording && recordPurpose === 'change' ? stopRecording : () => startRecording('change')} disabled={transcribing || loading}>
              {recording && recordPurpose === 'change' ? <Square size={22} fill="currentColor"/> : <Mic size={25}/>}
            </button>
            <strong>{recording && recordPurpose === 'change' ? 'Recording additional work…' : transcribing && recordPurpose === 'change' ? 'Transcribing…' : 'Speak the additional work'}</strong>
            <span>Example: “Replace the drainage pipe for an extra 500 rupees.”</span>
          </div>
          <label className="field-label" htmlFor="change-transcript">Additional-work transcript</label>
          <textarea id="change-transcript" rows="2" value={changeTranscript} onChange={e => setChangeTranscript(e.target.value)} placeholder="Your spoken request appears here…"/>
          <button className="primary-button" onClick={createChangeRequest} disabled={loading || transcribing || !changeTranscript.trim()}><PlusCircle size={17}/>{loading ? 'Creating change request…' : 'Submit change request'}</button>
          {changeMessage && <div className="confirmation-message"><AlertCircle size={16}/><span>{changeMessage}</span></div>}
        </section>}

        {changeHistory.length > 0 && <section className="feature-panel">
          <div className="feature-title"><History size={19}/><div><span className="step">CHANGE LOG</span><h3>Additional-work history</h3></div></div>
          {changeHistory.map((item, index) => <div className="change-item" key={item.id}>
            <div className="change-item-head"><strong>Change {index + 1}: {item.work_description}</strong><span className={`change-status ${item.status}`}>{item.status === 'pending' ? (item.revised_from ? 'Revised · pending' : 'Pending approval') : item.status === 'approved' ? 'Approved' : item.status === 'rejected' ? 'Rejected' : item.status === 'discussion' ? 'Discussion requested' : 'Updated'}</span></div>
            <div className="change-item-cost">Additional cost: ₹{money(item.additional_cost)}</div>
            {item.reason && item.reason !== 'Not specified' && <p>{item.reason}</p>}
            {item.customer_response && <p><strong>Customer response:</strong> {item.customer_response}</p>}
            {item.questions_or_uncertainties?.map((q, i) => <p key={i}>{q}</p>)}
          </div>)}
          {activeRole === 'customer' && pendingChange && <div className="customer-change-approval">
            <p><strong>Customer action required:</strong> Review the proposed additional work and amount. By voice, approve it, reject it, or ask to discuss it and explain why.</p>
            <button className="confirm-button" onClick={() => recording && recordPurpose === 'change-customer' ? stopRecording() : startRecording('change-customer')} disabled={transcribing || loading}>
              {recording && recordPurpose === 'change-customer' ? <><Square size={16} fill="currentColor"/> Stop & submit decision</> : <><Mic size={16}/> Speak your decision</>}
            </button>
            <span className="voice-hint">Say “I approve this change”, “I reject this change”, or “I want to discuss this change because…”</span>
          </div>}
          {changeMessage && <div className="confirmation-message"><CheckCircle2 size={16}/><span>{changeMessage}</span></div>}
        </section>}

        {customerApproved && <section className="feature-panel dispute-panel">
          <div className="feature-title"><MessageCircle size={19}/><div><span className="step">STEP 03</span><h3>Dispute Replay</h3></div></div>
          <p>Ask what was agreed, which extra work was approved, or how the current total was calculated. Answers are based on this agreement's recorded history.</p>
          <div className={`mic-panel compact-mic ${recording && recordPurpose === 'dispute' ? 'recording' : ''}`}>
            <button className="mic-button" onClick={recording && recordPurpose === 'dispute' ? stopRecording : () => startRecording('dispute')} disabled={transcribing || disputeLoading}>
              {recording && recordPurpose === 'dispute' ? <Square size={22} fill="currentColor"/> : <Mic size={25}/>}
            </button>
            <strong>{recording && recordPurpose === 'dispute' ? 'Listening to your question…' : transcribing && recordPurpose === 'dispute' ? 'Transcribing…' : 'Ask KaamPakka a question'}</strong>
            <span>Example: “How did the total become 2,000 rupees?”</span>
          </div>
          <label className="field-label" htmlFor="dispute-question">Question transcript</label>
          <textarea id="dispute-question" rows="2" value={disputeQuestion} onChange={e => setDisputeQuestion(e.target.value)} placeholder="Speak your question or type it here…"/>
          <button className="primary-button" onClick={askDisputeReplay} disabled={disputeLoading || transcribing || disputeQuestion.trim().length < 3}>{disputeLoading ? 'Reviewing agreement history…' : <><MessageCircle size={17}/> Replay agreement history</>}</button>
          {disputeAnswer && <div className="dispute-answer"><strong>KaamPakka explains</strong><p>{disputeAnswer}</p><button className="secondary-button" onClick={() => speak(disputeAnswer)}><Volume2 size={16}/> Read answer aloud</button></div>}
          <div className="notice"><AlertCircle size={16}/> Dispute Replay explains the recorded information. It does not decide who is right or provide a legal ruling.</div>
        </section>}

        <div className="notice"><AlertCircle size={16}/> This is a prototype record, not a legal contract. Agreement, approvals and change history are held in this browser session and are lost if the page is refreshed or closed.</div>
      </section>}

      <footer className="site-footer">© 2026 KAAMPAKKA</footer>
    </main>
  )
}
