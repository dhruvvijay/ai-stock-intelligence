import { remote } from "./remote";
export const mailReady = Boolean(
  process.env.RESEND_API_KEY && process.env.MAIL_FROM,
);
export async function send(to: string, subject: string, text: string) {
  if (!mailReady) throw Error("Mail disabled");
  const res = await remote("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [to],
      subject,
      text,
    }),
  });
  await res.body?.cancel();
  if (!res.ok) throw Error("Delivery failed");
}
