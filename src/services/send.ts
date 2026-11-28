import * as SMS from 'expo-sms';
import { Linking, Platform, Share } from 'react-native';
import type { Task } from '../model/types';

const digits = (phone: string) => phone.replace(/[^+\d]/g, '');

/**
 * Opens the ready-made message: the SMS composer with number and text filled in, WhatsApp with the text,
 * or the share sheet for any other app. iOS never lets an app send on its own, so the last tap is always the person's.
 * Resolves true when the message was (most likely) sent, so the task can be marked done.
 */
export async function sendPrepared(t: Pick<Task, 'phone' | 'message' | 'channel'>): Promise<boolean> {
  const text = t.message.trim();
  const phone = t.phone ? digits(t.phone) : '';

  if (t.channel === 'sms' && Platform.OS === 'web') {
    // iPhone Safari opens Messages with number and text from an sms: link
    await Linking.openURL(`sms:${phone}&body=${encodeURIComponent(text)}`);
    return false;
  }

  if (t.channel === 'sms' && (await SMS.isAvailableAsync())) {
    const { result } = await SMS.sendSMSAsync(phone ? [phone] : [], text);
    return result === 'sent';
  }

  if (t.channel === 'whatsapp') {
    const url = `whatsapp://send?${phone ? `phone=${encodeURIComponent(phone.replace('+', ''))}&` : ''}text=${encodeURIComponent(text)}`;
    try {
      await Linking.openURL(url);
      return false; // we can't know whether it was sent; the person ticks it
    } catch {
      // WhatsApp not installed: fall through to the share sheet
    }
  }

  const r = await Share.share({ message: text });
  return r.action === Share.sharedAction;
}
