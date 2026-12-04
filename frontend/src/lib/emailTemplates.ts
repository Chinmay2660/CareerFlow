export type EmailTemplate = { id: string; label: string; subject: string; body: string };

/** Placeholders: {name} recruiter first name, {role}, {company}, {me} your name. */
export const EMAIL_TEMPLATES: EmailTemplate[] = [
    { id: 'follow-up', label: 'Follow up on application', subject: 'Following up on my {role} application',
      body: 'Hi {name},\n\nI wanted to follow up on my application for the {role} role at {company}. I remain very interested and would be glad to share anything else that helps.\n\nCould you let me know where things stand and what the next steps are?\n\nThanks,\n{me}' },
    { id: 'after-interview', label: 'Thank you after interview', subject: 'Thank you, {role} interview',
      body: 'Hi {name},\n\nThank you for the time today. I enjoyed learning more about the {role} role at {company} and the team.\n\nPlease let me know if you need anything further from my side. I look forward to hearing about the next steps.\n\nBest,\n{me}' },
    { id: 'status', label: 'Ask for an update', subject: 'Quick check-in on {role}',
      body: 'Hi {name},\n\nHope you are doing well. I wanted to check in on the status of my {role} application at {company}. Is there any update you can share on the timeline?\n\nThank you,\n{me}' },
    { id: 'deadline', label: 'Request more time on an offer', subject: 'Offer decision timeline, {role}',
      body: 'Hi {name},\n\nThank you again for the offer for the {role} role at {company}. I am excited about it and want to make a considered decision.\n\nWould it be possible to extend the deadline by a few days? I can confirm by [date].\n\nBest regards,\n{me}' },
    { id: 'notice', label: 'Share notice period & expectations', subject: 'Notice period and expectations, {role}',
      body: 'Hi {name},\n\nSharing the details you asked for regarding the {role} role at {company}:\n\n- Notice period: [x days]\n- Current CTC: [x]\n- Expected CTC: [x]\n\nHappy to discuss any of this on a call.\n\nThanks,\n{me}' },
];

export function fillTemplate(text: string, vars: { name: string; role: string; company: string; me: string }): string {
    return text.replace(/\{(name|role|company|me)\}/g, (_, k: keyof typeof vars) => vars[k] || (k === 'role' ? 'the' : k === 'company' ? 'your company' : ''));
}
