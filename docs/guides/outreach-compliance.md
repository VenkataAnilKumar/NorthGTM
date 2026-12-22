# Outreach compliance

NorthGTM doesn't send email. When you copy an approved draft into your mail
client and send it, you are the sender, and the email laws where your
recipient is apply to you. Use the checklist below before you send.

This page is practical guidance, not legal advice. Sources were checked in
December 2026.

## Before you send: checklist

1. **Know where the recipient is.** Which rules apply depends mostly on the
   recipient's country.
2. **Check every claim.** Open each source in **Evidence** and confirm the
   page says what the draft says. A false claim can make a message misleading.
3. **Use your real identity.** Send from an address that names you or your
   company, with a subject line that matches the message.
4. **Add your postal address and an opt-out.** Every approved draft needs a
   signature with a physical address and a line such as "Reply 'stop' and I
   won't email you again." For US recipients, also make clear the message is
   a sales message.
5. **Keep a do-not-contact list.** Check it before every send, and add anyone
   who opts out or objects.
6. **For the EU and UK, add a privacy notice.** Say who you are, where you got
   their details, why you're writing, and that they can object. Link to your
   privacy policy.
7. **For Canada, confirm you have consent.** If you're relying on a published
   address, note where it was published.

## United States: CAN-SPAM

CAN-SPAM covers business-to-business email with no exception. Each message
must:

- have truthful sender and routing information;
- have a subject line that isn't misleading;
- identify itself as an advertisement;
- include a valid physical postal address;
- explain how to opt out of future email.

Honour opt-outs within 10 business days, and keep the opt-out working for at
least 30 days after you send. Each violating email can cost up to $53,088.

Source: [FTC, CAN-SPAM Act: A Compliance Guide for Business](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business).

## European Union and United Kingdom: GDPR

A named contact's work email, such as `jane.doe@example.com`, is personal data.
GDPR (and UK GDPR) applies when you research and email that person.

**Lawful basis.** Direct marketing "may be regarded as carried out for a
legitimate interest" (GDPR Recital 47). Before you rely on it, weigh your
interest against the person's, and record that assessment.

**Tell people where you got their data (Article 14).** When you collect
someone's details from another source, such as their company website, you must
give them privacy information. If you use the data to contact them, give it at
the latest in your first message. Include who you are, why you're processing
their data, the source, how long you keep it, and their rights.

**Right to object (Article 21).** People can object to direct marketing at any
time. Once they do, stop using their data for marketing. Tell them about this
right in your first message, clearly and separately from other information. The
UK ICO calls this right "absolute".

Sources: [GDPR, Regulation (EU) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng);
[ICO, When should we provide privacy information?](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/when-should-we-provide-privacy-information);
[ICO, Business-to-business marketing](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/).

EU countries also have their own rules on marketing email under national
ePrivacy laws. Check the rules in the recipient's country.

## United Kingdom: PECR

PECR's consent rule for marketing email doesn't apply to corporate
subscribers: limited companies, LLPs and some government bodies. You can email
them without prior consent, but you must:

- not disguise or conceal your identity;
- give a valid address where they can opt out.

Sole traders and some partnerships count as individuals. You need their
specific consent before you email them. The ICO says you should honour opt-outs
from companies too, and UK GDPR still applies to named contacts.

Source: [ICO, Business-to-business marketing](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/).

## Canada: CASL

CASL requires consent for every commercial electronic message, including
business-to-business. Each message must identify you, give contact details, and
include an unsubscribe mechanism. Act on an unsubscribe within 10 business
days.

Consent can be implied when the person has conspicuously published their email
address, didn't say they don't want unsolicited messages, and your message is
relevant to their business role. If any of those is missing, you need express
consent. The maximum penalty per violation is $1,000,000 for an individual
and $10,000,000 for a business.

Source: [Canada's Anti-Spam Legislation, S.C. 2010, c. 23](https://laws-lois.justice.gc.ca/eng/acts/E-1.6/FullText.html),
sections 6, 10, 11 and 20.

## Contacts imported from HubSpot

Contacts imported from HubSpot are personal data: name, job title and email.
NorthGTM copies them from your HubSpot account into
`~/.northgtm/gtm.sqlite3` on this computer and doesn't send them to any other
service. They fill a run's contact only when you pick one, and research and
search never get them.

To delete them:

- **One account:** **Delete contacts** on the account page. Importing again
  brings them back, so also remove them in HubSpot if the person objected.
- **An account you remove or delete**, or one an **Undo import** removes: its
  contacts are deleted with it; see
  [Delete GTM data](deleting-gtm-data.md).
- **A Space's:** delete the Space.
- **All of them:** delete NorthGTM's GTM database; see
  [Delete your data](security-and-privacy.md#delete-your-data).

Under GDPR, a privacy notice should say you got their details from your CRM.

## Do I have to say a draft was written with AI?

The EU AI Act's transparency rules (Article 50) apply from 2 August 2026. They
require disclosure when people interact directly with an AI system, and when
AI-generated text is published to inform the public on matters of public
interest, unless a person reviewed it and holds editorial responsibility. A
one-to-one email that you review and send yourself isn't named in either case.
Check with your counsel for your situation.

Sources: [AI Act Service Desk, Article 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50);
[European Commission, Transparency obligations under Article 50](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act).

## Related pages

- [Review and approve drafts](reviewing-drafts.md)
- [Security and privacy](security-and-privacy.md)
