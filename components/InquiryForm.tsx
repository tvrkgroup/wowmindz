"use client";

import { useState } from "react";
import CustomSelect from "./CustomSelect";
import Arrow from "./Arrow";

export default function InquiryForm() {
  const [type, setType] = useState<"feedback" | "inquiry">("inquiry");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus("");
    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, name, phone, email, message }),
      });

      const result = (await response.json()) as { ok: boolean; message?: string };
      if (!response.ok || !result.ok) {
        setStatus(result.message || "Submission failed");
        return;
      }

      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
      setStatus("Thank you. Your message has been received.");
    } catch {
      setStatus("Submission failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="inquiry-form" onSubmit={onSubmit}>
      <label>
        Message type
        <CustomSelect
          ariaLabel="Message type"
          value={type}
          onChange={(value) => setType(value === "feedback" ? "feedback" : "inquiry")}
          options={[
            { value: "inquiry", label: "Project inquiry" },
            { value: "feedback", label: "Feedback" },
          ]}
        />
      </label>
      <label>
        Name
        <input autoComplete="name" placeholder="Your full name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <label>
        Phone
        <input type="tel" autoComplete="tel" placeholder="Your phone number" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} required />
      </label>
      <label>
        Email (optional)
        <input type="email" autoComplete="email" placeholder="you@company.com" maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>
        Message
        <textarea rows={4} placeholder="How can we help?" maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} required />
      </label>
      <button type="submit" className="button" disabled={loading} aria-busy={loading}>
        {loading ? "Sending..." : "Send message"} <Arrow />
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
