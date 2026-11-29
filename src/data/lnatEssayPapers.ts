import type { EssaySet } from '../types';

export const LNAT_ESSAY_PAPERS = [
  {
    id: 'mixed-genres-essays',
    title: 'Mock essays: Mixed Genres',
    subtitle: 'Public contracts, honesty in exhibitions and limits on personalisation.',
    freeTier: true,
    prompts: [
      {
        id: 'lnat-contract-notices',
        theme: 'Public accountability',
        question: 'Should local authorities have to publish all unsuccessful bids for their contracts?',
        planningHints: [
          'Distinguish publishing prices and reasons for rejection from publishing every line of each proposal.',
          'Consider who could use the disclosure and at what stage it would be most useful.',
          'Test your rule against a first-time bidder with an idea rivals could copy.',
        ],
        counterArguments: [
          'Publishing bids makes favoritism harder to hide.',
          'Competitors could copy designs or use detailed prices to coordinate bids.',
        ],
        modelOutline: {
          thesis: 'Authorities should publish enough to explain the award, but not automatically release every bid in full.',
          points: [
            'Publish evaluation criteria in advance and publish scores and reasons after an award.',
            'Keep trade secrets and personal information out of blanket disclosure.',
            'Give independent reviewers access to the unredacted bids when a decision is challenged.',
          ],
          counterRebuttal: 'Redaction could conceal preferential treatment. Require a reason for each omission and let an independent reviewer overturn it.',
          sampleOpening: 'A losing contractor and a curious taxpayer need not see the same documents. What both need to know is whether the council bought what it said it was buying.',
        },
      },
      {
        id: 'lnat-exhibit-corrections',
        theme: 'Culture',
        question: 'When a museum corrects an inaccurate label, should it also display the original wording?',
        planningHints: [
          'Separate minor corrections from errors that shaped how an object or community was understood.',
          'Ask whether displaying the old wording beside the object could perpetuate the error.',
          'Consider a dated corrections record as an alternative.',
        ],
        counterArguments: [
          'Showing the mistake makes the institution’s changing standards available for scrutiny.',
          'Giving inaccurate wording equal prominence may suggest the two claims remain equally credible.',
        ],
        modelOutline: {
          thesis: 'Preserve the wording in a public record, and display it beside the object when the mistake is itself historically significant.',
          points: [
            'Put the best current account where casual visitors will read it.',
            'Date and explain consequential changes rather than silently rewriting the record.',
            'Display original wording with context when it helps explain the museum’s role in circulating a claim.',
          ],
          counterRebuttal: 'A record few people see is not a full answer for a widely repeated error. At the object, acknowledge the correction and point to the record.',
          sampleOpening: 'A museum should not keep giving bad directions in the name of transparency. But it should not make the fact that it gave them impossible to discover.',
        },
      },
      {
        id: 'lnat-checkout-pricing',
        theme: 'Commerce',
        question: 'Should an online shop be prohibited from changing the price of an item according to what it knows about the individual customer?',
        planningHints: [
          'Separate individual prediction from a price change applied to every shopper at the same time.',
          'Test the proposed rule on a published student discount and on a surprise premium inferred from browsing history.',
          'Explain whether disclosure alone would allow a shopper to protect their interests.',
        ],
        counterArguments: [
          'Personal prices could make some goods available to buyers who could not afford the standard price.',
          'A shopper offered only one price cannot tell whether the seller identified them as unusually willing to pay.',
        ],
        modelOutline: {
          thesis: 'Ban undisclosed individual price premiums rather than transparent discounts available on stated terms.',
          points: [
            'Use the price offered to an anonymous shopper as a benchmark.',
            'Allow openly stated discounts on terms customers can understand.',
            'Do not assume a generic notice that prices may vary reveals an individual premium.',
          ],
          counterRebuttal: 'A blanket rule would also catch beneficial discounts. A public baseline and disclosed eligibility preserve room for those discounts.',
          sampleOpening: 'A queue for a cheaper ticket advertises the fact that a cheaper ticket exists. A checkout screen that quietly sees each buyer as a different market affords no such clue.',
        },
      },
    ],
  },
  {
    id: 'close-reading-essays',
    title: 'Mock essays: Close Reading',
    subtitle: 'Journalistic responsibility, school rules and the use of vacant land.',
    freeTier: true,
    prompts: [
      {
        id: 'lnat-interview-approval',
        theme: 'Media',
        question: 'Should interviewees be entitled to approve direct quotations before they are published?',
        planningHints: [
          'Distinguish checking whether words and context are accurate from allowing the speaker to withdraw an awkward answer.',
          'Compare a vulnerable witness with a minister answering questions about public decisions.',
          'Specify how your rule would work when reporting a story under a deadline.',
        ],
        counterArguments: [
          'Advance checking can prevent a misleading quotation from doing lasting harm.',
          'Giving speakers a veto might make independent reporting less informative.',
        ],
        modelOutline: {
          thesis: 'Interviewees should have a route to correct material inaccuracies, not a general veto over publication.',
          points: [
            'Keep a reliable record of the words and enough of their context to check the meaning.',
            'Agree special protections in advance where a participant cannot assess foreseeable risks.',
            'Offer a reasonable opportunity to dispute an ambiguous quotation when feasible.',
          ],
          counterRebuttal: 'A correction after publication may not reach the first readers. That justifies advance checks in high-risk cases, not an unrestricted right to rewrite answers.',
          sampleOpening: 'The right to be quoted accurately does not include the right to have said something wiser. A useful publishing rule must protect the first without quietly granting the second.',
        },
      },
      {
        id: 'lnat-school-late-penalty',
        theme: 'Education',
        question: 'Should assessed schoolwork receive a lower mark simply because it was handed in late?',
        planningHints: [
          'Decide what the mark is supposed to measure: subject knowledge, reliability, or both.',
          'Compare a short delay on an individual assignment with delay on a shared project.',
          'Consider how extensions can be applied fairly without turning private circumstances into public explanations.',
        ],
        counterArguments: [
          'Extra time can give a late student an advantage even if they suffer no other penalty.',
          'A lower subject mark can conceal evidence of strong subject knowledge.',
        ],
        modelOutline: {
          thesis: 'Report subject attainment and lateness separately unless meeting a deadline is explicitly part of the skill being assessed.',
          points: [
            'Keep attainment reports informative to students and future teachers.',
            'Use a proportionate, separate response to unexcused lateness.',
            'Define controlled working time and extensions before assignments are issued.',
          ],
          counterRebuttal: 'Some people gain more revision time by submitting late. A firm latest submission date and reasonably administered extensions address this more directly than an unexplained deduction.',
          sampleOpening: 'A mark can say that the mathematics was weak or that the work arrived on Tuesday. It is no help to a pupil if it says both things without saying which.',
        },
      },
      {
        id: 'lnat-vacant-land-window',
        theme: 'Land and ownership',
        question: 'Should councils be able to open privately owned vacant land to the public while its owner awaits redevelopment?',
        planningHints: [
          'Define vacancy: distinguish abandoned sites, contaminated land and plots already being prepared for work.',
          'Consider who bears costs for access, maintenance and an accident.',
          'Test whether temporary access could postpone a project or make a later closure politically difficult.',
        ],
        counterArguments: [
          'A temporary use can benefit neighbours without preventing the owner’s eventual plans.',
          'Uncertain closure rights could raise the cost of bringing neglected land back into use.',
        ],
        modelOutline: {
          thesis: 'Allow a limited power for safe, genuinely idle sites, with a fixed end date and clear responsibility for costs.',
          points: [
            'Require evidence of prolonged vacancy and a viable public use.',
            'Make the council responsible for ordinary access and maintenance costs.',
            'Guarantee prompt closure once agreed redevelopment milestones are met.',
          ],
          counterRebuttal: 'Temporary users may come to depend on the site. State the closure conditions at the entrance from day one and require notice, not a veto.',
          sampleOpening: 'An empty plot can be an asset to its owner and an obstacle to everyone who walks around it. Those interests need not collide for the whole period in which nothing is being built.',
        },
      },
    ],
  },
] satisfies [EssaySet, EssaySet];
