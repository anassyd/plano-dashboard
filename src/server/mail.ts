import nodemailer from "nodemailer";
import { config } from "@/server/config";

type Mail = { to: string; subject: string; text: string };

/** Sends an email through SMTP. Without SMTP settings it prints the email in the server terminal instead. */
export async function sendMail(mail: Mail) {
  if (!config.smtp.host) {
    console.log(`\n[plano] Email (SMTP not configured, printed instead)\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }
  const transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  await transport.sendMail({ from: config.smtp.from, ...mail });
}

export function resetPasswordEmail(locale: "en" | "ar", name: string, link: string, minutes: number) {
  if (locale === "ar") {
    return {
      subject: "إعادة تعيين كلمة المرور في Plano",
      text: `مرحبًا ${name}،\n\nطلبت إعادة تعيين كلمة المرور. افتح الرابط التالي لاختيار كلمة مرور جديدة:\n${link}\n\nينتهي الرابط خلال ${minutes} دقيقة ويعمل مرة واحدة فقط.\nإذا لم تطلب ذلك فتجاهل هذه الرسالة.`,
    };
  }
  return {
    subject: "Reset your Plano password",
    text: `Hi ${name},\n\nSomeone asked to reset your password. Open this link to choose a new one:\n${link}\n\nThe link expires in ${minutes} minutes and works once.\nIf it wasn't you, ignore this email.`,
  };
}

export function notificationEmail(locale: "en" | "ar", type: "assigned" | "mentioned" | "commented", actorName: string, taskTitle: string, link: string) {
  if (locale === "ar") {
    const what = type === "assigned" ? "أسند إليك مهمة" : type === "mentioned" ? "أشار إليك في تعليق على" : "علّق على";
    return {
      subject: `${actorName} ${what}: ${taskTitle}`,
      text: `${actorName} ${what} «${taskTitle}».\n\nافتح المهمة:\n${link}`,
    };
  }
  const what = type === "assigned" ? "assigned you" : type === "mentioned" ? "mentioned you on" : "commented on";
  return {
    subject: `${actorName} ${what}: ${taskTitle}`,
    text: `${actorName} ${what} "${taskTitle}".\n\nOpen the task:\n${link}`,
  };
}
