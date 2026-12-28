import { useEffect, useRef, useState } from "react";
import { signupPhoneRequest, normalizeMemberPhone } from "@shared-supabase/memberIdentityClient";
import ExistingAccountNotice from "./ExistingAccountNotice";

// 이메일 가입의 첫 단계. 이메일을 적기 전에 휴대폰 번호부터 인증한다.
export default function SignupPhoneVerification({ phone, onPhoneChange, verified, onVerified, disabled, errorMessage = "", notice = "", usedChallengeId = null }) {
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [existingAccount, setExistingAccount] = useState(null);
  const codeInputRef = useRef(null);
  const normalizedPhone = normalizeMemberPhone(phone);
  const isPhoneReady = /^010\d{8}$/.test(normalizedPhone);
  const duplicate = existingAccount?.phone === normalizedPhone;
  // 다른 이메일에 이미 쓴 인증은 다시 확인할 수 없어 코드 칸을 거둔다.
  const currentChallenge = challenge?.phone === normalizedPhone && challenge.id !== usedChallengeId;
  const shownError = error || (verified ? "" : errorMessage);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => { if (challenge) codeInputRef.current?.focus(); }, [challenge]);
  const send = async () => {
    if (busy || cooldown || !isPhoneReady) return;
    setBusy(true); setError("");
    try {
      const result = await signupPhoneRequest({ action: "send", phone: normalizedPhone });
      setCode(""); setCooldown(60); setChallenge({ ...result, phone: normalizedPhone });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const verify = async (value) => {
    if (!challenge || busy || value.length !== 6) return;
    setBusy(true); setError("");
    try {
      const result = await signupPhoneRequest({ action: "verify", id: challenge.id, secret: challenge.secret, code: value });
      if (result.status === "existing_account") { setExistingAccount({ ...challenge, accounts: result.existing_accounts }); onVerified(null); return; }
      onVerified(challenge);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const submitOnEnter = (action) => (event) => {
    if (event.key !== "Enter" || event.nativeEvent?.isComposing) return;
    event.preventDefault(); action();
  };
  return <div className={`public-auth-field-row ${shownError ? "is-error" : ""}`}>
    <label className="public-auth-field-row__label" htmlFor="public-signup-phone">휴대폰 번호 <span className="public-auth-field-row__required">*</span></label>
    <div className="public-auth-field-row__control public-auth-field-row__control--with-send">
      <input className="public-auth-field-row__input" id="public-signup-phone" type="tel" autoComplete="tel" placeholder="010-1234-5678" value={phone} disabled={disabled || busy || verified} onChange={(event) => { setError(""); onPhoneChange(event); }} onKeyDown={submitOnEnter(send)} />
      {!verified && !duplicate && <button type="button" className="public-auth-field-row__send" disabled={disabled || busy || cooldown > 0 || !isPhoneReady} onClick={send}>{cooldown ? `${cooldown}초` : currentChallenge ? "다시 받기" : "인증번호 받기"}</button>}
      {verified && !disabled && <button type="button" className="public-auth-field-row__send public-auth-field-row__send--quiet" onClick={() => { onVerified(null); setChallenge(null); setCode(""); setError(""); }}>번호 변경</button>}
    </div>
    {currentChallenge && !verified && !duplicate && <div className="public-auth-field-row__control public-auth-field-row__control--with-send">
      <input ref={codeInputRef} aria-label="휴대폰 인증번호" className="public-auth-field-row__input" autoComplete="one-time-code" inputMode="numeric" placeholder="문자로 받은 6자리" maxLength={6} value={code} disabled={busy} onChange={(event) => { const next = event.target.value.replace(/\D/g, ""); setCode(next); verify(next); }} onKeyDown={submitOnEnter(() => verify(code))} />
      <button type="button" className="public-auth-field-row__send" disabled={busy || code.length !== 6} onClick={() => verify(code)}>확인</button>
    </div>}
    {duplicate ? <ExistingAccountNotice accounts={existingAccount.accounts} onRetry={() => { setExistingAccount(null); setChallenge(null); setCode(""); }} />
      : shownError || verified || notice ? <p className={`public-auth-inline-message public-auth-inline-message--${shownError ? "error" : verified ? "success" : "info"}`} role={shownError ? "alert" : "status"}>{shownError || (verified ? "휴대폰 인증 완료" : notice)}</p> : null}
  </div>;
}
