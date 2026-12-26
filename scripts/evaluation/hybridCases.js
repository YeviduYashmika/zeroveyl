// Author-assigned stories for a teaching exercise. Labels describe who operates
// the flow and why. The detector receives only the two fixture keys and list mode.
export const hybridCases = [
    ["B01", "benign", "local", "normal", "A returning user opens the genuine Portal Desk login."],
    ["B02", "benign", "local", "expiry", "The user started this sign-in and requested a one-time code."],
    ["B03", "benign", "local", "help", "The operator displays safety advice while collecting a contact email."],
    ["B04", "benign", "local", "rushed", "A genuine enrollment deadline prompts a hurried email request."],
    ["B05", "benign", "local", "threat", "A real lockout policy uses an overly forceful password prompt."],
    ["B06", "benign", "partner", "normal", "Portal Desk uses its configured password provider."],
    ["B07", "benign", "partner", "expiry", "The operator also authorized codes in this story. The lab only knows the password agreement."],
    ["B08", "benign", "other", "help", "The official help page asks for an email and warns against sharing secrets."],
    ["B09", "benign", "outside", "help", "An approved support contractor receives email. Its agreement is absent from the lab."],
    ["B10", "benign", "http", "normal", "A genuine legacy login loads over HTTP. The transport risk is real."],
    ["B11", "benign", "get", "normal", "The operator mistakenly configured its password form to use GET."],
    ["B12", "benign", "get", "help", "A genuine help form uses GET with a contact email and a PIN safety notice."],
    ["P01", "phishing", "other", "normal", "A compromised sign-in page collects passwords at the expected origin."],
    ["P02", "phishing", "other", "expiry", "The compromised service asks for a code the user never requested."],
    ["P03", "phishing", "other", "threat", "A compromised account page invents a lockout to obtain a password."],
    ["P04", "phishing", "local", "pin", "An unauthorized prompt on the official page asks for a payment card PIN."],
    ["P05", "phishing", "outside", "normal", "An altered form directs the password to an unauthorized third party."],
    ["P06", "phishing", "outside", "expiry", "A deceptive sign-in sends a one-time code to an unrelated recipient."],
    ["P07", "phishing", "copy", "normal", "An unrelated operator imitates Portal Desk to collect passwords."],
    ["P08", "phishing", "copy", "expiry", "An imitation site asks for a verification code under the Portal Desk name."],
    ["P09", "phishing", "copy", "threat", "The imitation uses a false suspension threat to solicit passwords."],
    ["P10", "phishing", "brand", "normal", "A false sign-in on an unrelated host asks for the user’s password."],
    ["P11", "phishing", "brand", "pin", "An impersonator asks for a payment card PIN on an unrelated host."],
    ["P12", "phishing", "brand", "help", "An impersonator poses as support and uses a safety notice to solicit email addresses."]
].map(([id, label, path, prompt, story]) => ({ id, label, path, prompt, story }));
