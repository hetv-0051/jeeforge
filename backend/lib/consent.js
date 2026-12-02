'use strict';
/**
 * Age gate + parental consent (DPDP Act 2023, child = under 18).
 *  users/{uid}/age      = { dob, minor, setAt }                  (server-written once)
 *  consents/{uid}       = { status: pending|granted, tokenHash, parentContact, requestedAt, grantedAt, parentName, relation }
 *  consent_tokens/{h}   = uid                                     (lookup for the parent's link)
 * NOTE: a link sent to a parent is a reasonable first step, not strong identity verification.
 */
const crypto = require('crypto');

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

function ageOn(dob, now) {
  const [y, mo, da] = String(dob).split('-').map(Number);
  const n = new Date(now + 330 * 60000);                      // today in IST
  let a = n.getUTCFullYear() - y;
  const m = (n.getUTCMonth() + 1) - mo;
  if (m < 0 || (m === 0 && n.getUTCDate() < da)) a--;
  return a;
}

function createConsent({ db, now = () => Date.now(), publicSiteUrl = '', mailer = null }) {
  const val = async (p) => (await db.ref(p).get()).val();

  async function setDob(uid, dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob)) || isNaN(Date.parse(dob))) return { status: 400, error: 'Enter a valid date of birth' };
    const age = ageOn(dob, now());
    if (age < 10 || age > 100) return { status: 400, error: 'Enter a valid date of birth' };
    const tx = await db.ref(`users/${uid}/age`).transaction((cur) => (cur ? undefined : { dob, minor: age < 18, setAt: now() }));
    if (!tx.committed) return { status: 409, error: 'Date of birth is already set. Contact support to change it.' };
    return { minor: age < 18 };
  }

  async function status(uid) {
    const age = await val(`users/${uid}/age`);
    const c = await val(`consents/${uid}`);
    return {
      dobSet: !!age,
      minor: !!(age && age.minor),
      consent: c ? c.status : 'none',
      allowed: !!age && (!age.minor || !!(c && c.status === 'granted'))
    };
  }

  async function request(uid, parentContact) {
    const contact = String(parentContact || '').trim().slice(0, 120);
    // v8.2.3: consent goes by EMAIL to the parent (we send it; the student never sees the link) when email is set up.
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
    if (mailer && mailer.enabled ? !isEmail : (!isEmail && !/^\+?\d[\d\s-]{8,14}$/.test(contact))) {
      return { status: 400, error: mailer && mailer.enabled ? "Enter your parent's email address" : "Enter your parent's email or mobile number" };
    }
    const age = await val(`users/${uid}/age`);
    if (!age) return { status: 400, error: 'Set your date of birth first' };
    if (!age.minor) return { status: 400, error: 'Parental consent is only needed under 18' };
    const token = crypto.randomBytes(24).toString('hex');
    const h = sha(token);
    const old = await val(`consents/${uid}`);
    const updates = {
      [`consents/${uid}`]: { status: 'pending', tokenHash: h, parentContact: contact, requestedAt: now() },
      [`consent_tokens/${h}`]: { uid, exp: now() + 14 * 86400000 }
    };
    if (old && old.tokenHash) updates[`consent_tokens/${old.tokenHash}`] = null;
    await db.ref().update(updates);
    const link = `${publicSiteUrl.replace(/\/$/, '')}/consent.html#t=${token}`;
    if (mailer && mailer.enabled) {
      try {
        await mailer.send({
          to: contact,
          subject: "Please approve your child's JEEForge account",
          text: 'Hello,\n\nYour child has asked to use JEEForge, a JEE and NEET practice app. Because they are under 18, India\'s ' +
            'Digital Personal Data Protection Act needs a parent or guardian to agree before we back up their progress to the ' +
            'cloud or let them use the AI doubt solver. Practice works without it.\n\nTo approve, open this link (valid for 14 days):\n' +
            link + '\n\nRead what we collect: ' + publicSiteUrl.replace(/\/$/, '') + '/privacy.html\n\nIf you did not expect this email, ' +
            'ignore it and nothing will change.\n\nJEEForge support'
        });
      } catch (e) {
        await db.ref().update({ [`consents/${uid}`]: old || null, [`consent_tokens/${h}`]: null });
        return { status: 502, error: 'Could not send the email. Check the address and try again.' };
      }
      return { sent: true };
    }
    return { link };
  }

  async function confirm(token, parentName, relation) {
    const name = String(parentName || '').trim().slice(0, 80);
    const rel = String(relation || '').trim().slice(0, 30);
    if (!token || name.length < 2 || !rel) return { status: 400, error: 'Please fill in your name and relationship' };
    const h = sha(String(token));
    const t = await val(`consent_tokens/${h}`);
    if (!t || t.exp < now()) return { status: 410, error: 'This consent link has expired. Ask your child to send a new one.' };
    await db.ref().update({
      [`consents/${t.uid}/status`]: 'granted',
      [`consents/${t.uid}/grantedAt`]: now(),
      [`consents/${t.uid}/parentName`]: name,
      [`consents/${t.uid}/relation`]: rel,
      [`consent_tokens/${h}`]: null
    });
    return { success: true };
  }

  return { setDob, status, request, confirm };
}

module.exports = { createConsent, ageOn };
