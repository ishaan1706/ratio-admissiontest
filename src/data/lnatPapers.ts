import type { PracticeLevel } from '../lib/practiceDifficulty';
import type { LnatPassage, LnatQuestion, LnatSkill, QuestionOption } from '../types';

type Choice = [text: string, explanation: string];
type Item = [
  practiceLevel: PracticeLevel,
  skill: LnatSkill,
  paragraph: number,
  stem: string,
  rationale: string,
  correct: 0 | 1 | 2 | 3,
  choices: [Choice, Choice, Choice, Choice],
  difficulty?: LnatQuestion['difficulty'],
];

function passage(
  id: string,
  title: string,
  domain: string,
  sourceStyle: string,
  paragraphs: string[],
  items: Item[],
): LnatPassage {
  const letters: QuestionOption['letter'][] = ['A', 'B', 'C', 'D'];
  return {
    id,
    title,
    domain,
    sourceStyle,
    paragraphs,
    wordCount: paragraphs.join(' ').trim().split(/\s+/).length,
    freeTier: true,
    questions: items.map(([practiceLevel, skill, paragraphRef, stem, rationale, correct, choices, difficulty], i) => ({
      id: `${id}-q${i + 1}`,
      passageId: id,
      skill,
      paragraphRef,
      stem,
      rationale,
      correctLetter: letters[correct],
      options: choices.map(([text, explanation], j) => ({ letter: letters[j], text, explanation })),
      difficulty: difficulty ?? 'Standard',
      practiceLevel,
    })),
  };
}

export const NEW_MOCK_PASSAGES = [
  passage('lm-noise', 'The Quietest Window', 'Environmental science', 'Science column · Measurement', [
    'The residents of Mill Street petitioned for quieter road surfacing. They were disappointed when the council sent them a graph showing that their street was quieter than its two nearest neighbours. The graph was not fabricated. A meter on the library roof had recorded less sound energy in twenty-four hours than meters beside either of the other roads. What the graph did not say was that sound in Mill Street tended to come in isolated bursts. On the busier roads it was more nearly continuous.',
    'A researcher persuaded the council to repeat the survey with volunteer listeners. One task was to read a short story next to an open window and mark the page whenever the street made them lose their place. Some volunteers were interrupted more often on Mill Street despite a lower meter reading. That did not make reading a generally better measure of noise. It made the test a better measure of a particular sort of disruption. For someone trying to hold a conversation, it might be the length of an interruption that mattered rather than its suddenness.',
    'When the council commissioned its first survey, it was looking for a single figure with which to compare streets. There is nothing inherently wrong with finding one. The objection is to deciding that the smallest number must indicate the least serious problem before asking what the figure is supposed to stand for. The most expensive mistake would be to install quieter surfacing on the wrong street and announce that the people whose sleep it was meant to improve must, by now, be sleeping better.',
  ], [
    [1, 'Inference', 1, 'What does the passage state as a fact, rather than as somebody’s judgement of disturbance?', 'The first survey actually records a comparison of sound energy.', 2, [
      ['Mill Street presents the most serious problem for sleepers.', 'The text neither measured sleep nor established a severity ranking.'],
      ['Brief interruptions matter more than continuous sound.', 'The passage makes the answer depend on the activity.'],
      ['The Mill Street meter recorded less sound energy than either comparator.', 'This is the reported result of the first survey.'],
      ['The council sent the graph to discourage further complaints.', 'No motive of this kind is established.'],
    ]],
    [3, 'Structure & Evidence', 2, 'Why introduce a conversation after describing the reading task?', 'It qualifies the reading test by introducing an activity sensitive to a different feature.', 1, [
      ['To propose replacing silent reading with recorded speech in all surveys.', 'No single replacement is proposed.'],
      ['To show that the suitable measure of disruption depends on the activity.', 'Losing one’s place and losing part of a conversation need not respond to the same sounds.'],
      ['To show that participants were allowed to speak during the experiment.', 'The conversation is hypothetical.'],
      ['To establish why the other streets produced fewer reading interruptions.', 'The illustration does not explain the comparator results directly.'],
    ]],
    [4, 'Assumption & Flaw', 3, 'What does the objection to the council’s inference depend on?', 'The comparison is informative only if the number measures what matters for the decision.', 0, [
      ['A street can rank low on the chosen measure and still be seriously disruptive.', 'The reading task illustrates how the two rankings can diverge.'],
      ['The meters must have differed in their sensitivity.', 'The author explicitly accepts the meter readings.'],
      ['Residents can normally report exact differences in sound energy.', 'The distinction does not require unaided energy estimates.'],
      ['The best policy always uses a different test for each resident.', 'The author calls for a suitable measure, not a personalised policy.'],
    ]],
    [3, 'Tone & Attitude', 3, 'How does the final sentence treat the hypothetical announcement?', 'It uses dry irony to underline the gap between a measured intervention and lived experience.', 3, [
      ['As a generous interpretation of the council’s intentions.', 'It is a warning about misplaced confidence, not a defence.'],
      ['As evidence that the council has already installed the surface.', 'The mistake is hypothetical.'],
      ['As the residents’ expression of gratitude.', 'The council, not the residents, is imagined announcing it.'],
      ['As a pointed example of declaring a result that has not been shown.', 'The announcement presumes better sleep without establishing it.'],
    ]],
  ]),
  passage('lm-bridge', 'Permission to Cross', 'Law', 'Case comment · Fictional judgment', [
    'For sixty years the tenants of Halmer Wharf crossed a strip of private land to reach the bus stop. A notice at either end read “Crossing by consent of the owner”. The most recent owner put up a fence. A county judge held that the crossing could not be treated as a right acquired by long use: users who passed both notices could hardly say they had crossed as if they had independent authority to do so. The judge rejected an argument that the number of people who had used the path made the notices irrelevant.',
    'That decision did not dispose of the whole dispute. In 2010 the owner gave the tenants’ association a signed undertaking to keep a pedestrian crossing until the council opened another route. The fence was erected while the alternative was still under construction. An appellate court agreed with the county judge about long use, but ordered the owner to reopen the path on the basis of the undertaking. It took particular care not to decide whether the undertaking gave any individual tenant a permanent interest in the land.',
    'Newspaper accounts turned the result into a triumph for ancient paths. There is a more useful lesson. The fact that a person does something by permission does not tell us everything about the obligations of the person who permits it. I can lend a book without giving away ownership of it. If I have undertaken not to ask for it back until the borrower’s examination is over, the fact that it is still mine does not answer the question of when I may demand it back.',
  ], [
    [2, 'Inference', 2, 'Which statement follows from the appellate judgment as described?', 'The order rests on the undertaking; it does not resolve a permanent right.', 1, [
      ['Each tenant acquired a permanent right to cross in 2010.', 'That issue was expressly left undecided.'],
      ['The owner was obliged to reopen the path despite the failure of the long-use argument.', 'The undertaking independently supported the order.'],
      ['No owner may fence a path until a council supplies another one.', 'That condition came from this owner’s promise.'],
      ['The court rejected the view that passage had been with consent.', 'It agreed with the county judge on that point.'],
    ]],
    [3, 'Main Argument', 3, 'What lesson does the writer prefer to the newspaper interpretation?', 'Permission and binding limits on its withdrawal can coexist.', 0, [
      ['Permission to use property does not rule out an obligation to let that use continue for a time.', 'This is the distinction illustrated by the judgment and the book.'],
      ['A route used for long enough always stops being a matter of consent.', 'Both courts rejected that account of this route.'],
      ['An express undertaking operates only if the user acquires ownership.', 'The book illustrates the opposite.'],
      ['Newspapers should report only decisions that create a permanent right.', 'The criticism concerns inaccuracy, not what is worth reporting.'],
    ]],
    [3, 'Structure & Evidence', 3, 'In the analogy, what corresponds to the opening of the alternative route?', 'Both events mark the endpoint of the promise, without transferring ownership.', 3, [
      ['The first occasion on which the book is borrowed.', 'That starts the use; it does not end the promise.'],
      ['The borrower’s request to keep the book indefinitely.', 'There is no such request in the analogy.'],
      ['An acknowledgment that the lender still owns the book.', 'Ownership remains unchanged throughout.'],
      ['The end of the borrower’s examination.', 'This is the condition after which the lender may demand return.'],
    ]],
  ]),
  passage('lm-chairs', 'Who Gets the Folding Chairs?', 'Ethics', 'Philosophy column · Fair allocation', [
    'The lecture theatre has twelve folding chairs, and the organiser has promised them to whoever asks first. A student points out that several audience members cannot remain standing. The organiser replies that first come, first served is fair because it uses exactly the same test for everybody. The student does not dispute that the test is the same. She asks what it tests. In this case, it tests the ability to come early, not the degree to which a chair enables someone to attend.',
    'It would be a mistake to infer that need should always decide. Suppose two people can both stand comfortably and want to sit next to a friend. Making each submit evidence of the strength of a friendship would make the organiser’s job intrusive and absurd. An arrival rule is often a decent solution to minor competing preferences. Its attractions change when the resource makes a substantial difference to one claimant and scarcely any to the other.',
    'A rule can be easy to administer without being simple to justify. That is not an objection to every easy rule. It is an objection to citing ease, or sameness, as if these supplied all the reasons we could ever need. In the lecture theatre the organiser need not start inspecting medical histories. She can reserve a few seats for anyone who says standing is difficult, and give the others away as people arrive. If doing so feels less tidy, she may have located the only loss she actually has to defend.',
  ], [
    [3, 'Main Argument', 3, 'Which position best fits the column?', 'A uniform rule may be defensible, but not merely because it applies uniformly.', 1, [
      ['The goal of an allocation rule should be to put everyone through the same procedure.', 'The article challenges the idea that procedural sameness settles fairness.'],
      ['A rule based on arrival is sometimes fair but can overlook a decisive difference in need.', 'The two examples mark the limits of the same rule.'],
      ['Organisers should rank all requests according to need.', 'The friendship example rejects universal ranking.'],
      ['The fairest allocation is the one that requires the least explanation.', 'Ease is expressly insufficient by itself.'],
    ]],
    [4, 'Structure & Evidence', 2, 'Why does the writer raise the example of friends wanting adjacent seats?', 'The example narrows the preceding objection rather than abandoning it.', 3, [
      ['To assert that friendship is less reliable than medical evidence.', 'The example is about not demanding comparisons, not the truth of either claim.'],
      ['To offer a second instance where first arrival is unjustified.', 'The writer says an arrival rule is decent in minor cases.'],
      ['To explain why organising a lecture requires disclosing personal information.', 'The passage argues against making disclosure routine.'],
      ['To illustrate a situation in which comparing needs would have costs out of proportion to the stakes.', 'Intrusive proof is absurd when both people can stand comfortably.'],
    ], 'Challenging'],
    [4, 'Inference', 3, 'Which proposal is most consistent with the last paragraph?', 'The proposed compromise separates consequential access needs from ordinary preferences.', 2, [
      ['Allocate all seats by a draw after the lecture starts.', 'The proposal would not set aside seats for those who need them.'],
      ['Require every claimant to show clinical evidence before coming in.', 'The author explicitly avoids medical inspection.'],
      ['Reserve some places on the basis of stated difficulty and release others in arrival order.', 'That preserves the simple rule where competing needs do not dominate.'],
      ['Mark all chairs unavailable to avoid deciding between claims.', 'Withdrawing the resource does not address the access concern.'],
    ]],
    [4, 'Tone & Attitude', 3, 'What is implied by the reference to tidiness in the last sentence?', 'The writer regards procedural neatness as a modest benefit relative to enabling attendance.', 0, [
      ['Administrative neatness may be the only substantial advantage of refusing the change.', 'The line shrinks the significance of the objection to a mixed rule.'],
      ['Untidy seating will prevent the audience hearing the lecture.', 'Tidiness concerns the procedure, not arrangement or acoustics.'],
      ['The organiser is too careless to apply any rule consistently.', 'The criticism is not of her ability or diligence.'],
      ['The organiser should feel ashamed whenever a rule has exceptions.', 'The writer argues that these differences justify a less uniform rule.'],
    ]],
  ]),
  passage('lm-voice', 'A Voice Between Tracks', 'Media', 'Radio criticism · Audio editing', [
    'In the original tape, the baker pauses when asked why he sold his shop. A delivery van is reversing outside, and he waits for it to pass. “I had agreed to sell it by then,” he says. In the broadcast the van is gone, but the silence remains. Several reviewers called it the moment in which the baker confronts his regret. The producer was pleased to hear this. She said she had deliberately resisted the fashion for speeding interviews up.',
    'A silence is as much an editorial decision as any word. The producer did not manufacture the space between question and answer. She removed the circumstance that explained the space to a listener who was there. This does not make every cut deceptive. A microphone catches many noises that even the people in the room hardly notice. Cutting them can give a remote listener a closer impression of the occasion. Here it did something else: it left an effect in place and removed the most straightforward account of its cause.',
    'The obvious repair would be to leave the van in. Another would be to shorten the silence. A third would be to keep the edited moment but not describe the series as an unvarnished record. What would not repair it is an assurance that no syllable has been altered. That assurance answers a question about verbal fidelity when the concern is about what the assembled recording leads someone to believe.',
  ], [
    [2, 'Assumption & Flaw', 2, 'Which inference by the reviewers is most directly undermined?', 'They attributed the pause to an emotion despite a more immediate external cause.', 2, [
      ['The broadcast contained some of the baker’s words.', 'The broadcast uses his quoted answer.'],
      ['The sale had been agreed before the time he refers to.', 'The account quotes the baker saying so.'],
      ['The delay before answering was evidence of the baker’s regret.', 'The omitted van explains the delay without appealing to regret.'],
      ['The edit retained a silence before the answer.', 'It explicitly retained the silence.'],
    ]],
    [4, 'Structure & Evidence', 2, 'What purpose does the sentence about unnoticed sounds serve?', 'It makes room for edits that improve, rather than compromise, fidelity.', 1, [
      ['It proposes that the van was probably unnoticed by the baker.', 'He explicitly waited for it.'],
      ['It distinguishes the disputed cut from editing that can reproduce the participants’ experience more accurately.', 'Some noises are prominent on tape but not to people present.'],
      ['It gives a reason to retain every sound recorded in an interview.', 'It is a reason why removing some sounds can be appropriate.'],
      ['It excuses any cut as long as the journalist notices it.', 'The concern is what the cut causes a listener to infer.'],
    ]],
    [5, 'Main Argument', 3, 'What is the central distinction in the review?', 'Keeping the spoken words intact does not guarantee an accurate portrayal of the exchange.', 3, [
      ['A distinction between live interviews and interviews conducted by telephone.', 'The medium of transmission is not the issue.'],
      ['A distinction between a recording’s length and the number of interviews it contains.', 'Neither feature addresses the misleading pause.'],
      ['A distinction between interviews that contain silence and those that do not.', 'The writer objects to the context of this silence, not silence itself.'],
      ['A distinction between preserving what was said and preserving what the circumstances made it mean.', 'The change in meaning occurred without altering the baker’s words.'],
    ]],
  ]),
  passage('lm-quilt', 'An Exact Replacement', 'Conservation', 'Exhibition essay · Textile repair', [
    'The blanket on the wall has a square of dark blue cloth in one corner. The conservator who put it there rejected a lighter dye that would have made the repair almost invisible. Had the blanket been a stage prop, she says, she would have used the lighter dye without hesitation. But the blanket is one of several made at a night school that taught sewing alongside arithmetic. The repairs made by its owners are part of what it shows. A modern patch passed off as an old one would add a false entry to that record.',
    'One visitor writes that if the blue square is honest, the blanket ought to have been left unrepaired. That conclusion is less obvious than it sounds. There were loose threads at the corner and they were drawing intact fabric out with them. Leaving the blanket untouched would not have preserved the object exactly as received. It would have permitted a new change and made that change difficult to reverse. The decision about whether to intervene is not identical to the decision about whether to show that one has intervened.',
    'Nor is visibility a reason to make the patch the most arresting detail in the room. If every repair demanded an immediate explanation, the garments on display would become illustrations in a history of conservation rather than in a history of dress. The blue square is clear enough to a person who looks at it closely. It does not announce itself to everyone who passes the door. The conservator is trying to make a distinction available, not to make it unavoidable.',
  ], [
    [3, 'Structure & Evidence', 1, 'What is the role of the stage prop in the opening paragraph?', 'The comparison shows why the purpose of an object affects how a repair should appear.', 0, [
      ['It supplies a case in which concealing a repair would not misrepresent the history the object is meant to show.', 'A stage prop need not document earlier owners’ repairs.'],
      ['It suggests that theatre fabrics are cheaper to repair than museum fabrics.', 'No cost difference is given.'],
      ['It gives the audience a reason to mistake the blanket for a prop.', 'It is a counterfactual, not a competing account of the blanket.'],
      ['It explains why the night school taught sewing.', 'The stage example has nothing to do with the curriculum.'],
    ]],
    [4, 'Assumption & Flaw', 2, 'What does the conservator’s description of the loose threads challenge?', 'Inaction would not have kept the blanket in the state in which it arrived.', 2, [
      ['The idea that a patch can be visible without changing the record.', 'The discussion of loose threads addresses what happens if no repair is made.'],
      ['The claim that the new square can be removed instantly.', 'The visitor makes no claim about instant removal.'],
      ['The assumption that declining to repair would leave the relevant fabric unchanged.', 'Continued loss of the intact fabric is a change.'],
      ['The view that an owner’s repair can be historically interesting.', 'The essay relies on that view.'],
    ]],
    [4, 'Inference', 3, 'Which design decision best fits the writer’s position?', 'A modern repair should be discoverable without dominating the exhibit.', 3, [
      ['Install a spotlight that makes the patch the first thing every visitor sees.', 'This would make the conservation intervention dominate.'],
      ['Match the patch so closely that even a close inspection cannot distinguish it.', 'The point is to make the intervention discoverable.'],
      ['Display only the patches and put the rest of the blanket into storage.', 'That subordinates the history of dress to repair techniques.'],
      ['Make the patch distinguishable from nearby cloth on close inspection.', 'This gives an interested visitor access to the distinction.'],
    ]],
    [5, 'Main Argument', 3, 'Which principle best summarises the essay?', 'A legible repair can preserve material without adding false evidence or distracting from the object.', 1, [
      ['Preservation is most successful when no replacement material is ever used.', 'The loose threads motivate a repair.'],
      ['A necessary intervention should be identifiable without becoming the subject of the display.', 'This reconciles the arguments in all three paragraphs.'],
      ['The appearance of every repaired object should match its condition when it was made.', 'Modern imitation may be historically misleading.'],
      ['The owner of an object is the only person entitled to alter it.', 'The passage endorses the conservator’s intervention.'],
    ]],
  ]),
  passage('lm-grid', 'The Generator in January', 'Economics', 'Policy brief · Reserve capacity', [
    'A town hired a spare generator for the winter after a substation fire the year before. This year the machine was switched on only twice, both times for routine testing. At the spring review, a councillor divided the hire charge by the hours it ran. No machine, he said, could justify a price per running hour that high. The engineer replied that the town had not hired hours of generation. It had hired the right to obtain them without waiting for another town to finish with the machine.',
    'The engineer’s argument is not a cheque for any amount. A pump that could clear the substation more quickly might cost less and reduce one important class of outage. A shared generator kept close enough to meet a specified delivery time might also be cheaper. Neither possibility is priced by counting retrospectively how often the spare machine ran. The useful comparison is between the cost of having each arrangement in place and the consequences of the foreseeable failures it could and could not cover.',
    'A comparison conducted in spring runs a particular risk. The town knows which failures did not occur this winter and is tempted to let that knowledge enter a decision about what it reasonably could have expected in autumn. Learning from a winter without an outage is legitimate. Treating each uneventful winter as if its outcome had been known in advance is not. By the time the emergency supply is plainly needed, it may be too late to purchase the assurance that it will arrive at once.',
  ], [
    [2, 'Inference', 1, 'What does the engineer say the town paid for?', 'The hire secured priority access, irrespective of actual use.', 2, [
      ['A promise that the substation would not fail again.', 'A spare generator does not prevent a substation failure.'],
      ['A specified number of hours the machine actually operated.', 'The engineer rejects this description of the contract.'],
      ['The option to generate power without waiting for a machine to become free elsewhere.', 'That is the practical right the paragraph identifies.'],
      ['Installation of a more efficient generator in the substation.', 'The machine was a hired spare, not a replacement installation.'],
    ]],
    [4, 'Structure & Evidence', 2, 'Why does the brief include the drainage pump?', 'It concedes that an alternative may cover some failures more cheaply.', 0, [
      ['To show why defending a readiness cost need not mean endorsing this particular hire.', 'The author considers a different way of mitigating some outages.'],
      ['To establish that every possible power cut is caused by flooding.', 'The pump addresses only one class of outage.'],
      ['To show that a pump would certainly be cheaper than any reserve generator.', 'The passage says it might cost less.'],
      ['To identify what the town actually bought.', 'The pump is a potential alternative.'],
    ]],
    [5, 'Assumption & Flaw', 3, 'Which reasoning is the final paragraph chiefly warning against?', 'It warns against judging earlier decisions using facts unavailable at the time.', 1, [
      ['Updating a risk estimate when further observations become available.', 'The passage calls learning from a winter legitimate.'],
      ['Concluding that precautions were unreasonable solely because the event did not occur.', 'This treats the later outcome as if it settled what was knowable then.'],
      ['Comparing alternative ways of providing a standby service.', 'The author recommends making that comparison.'],
      ['Reassessing readiness when a supplier changes its delivery guarantee.', 'The argument does not rule out reassessment on new contractual evidence.'],
    ], 'Challenging'],
  ]),
  passage('lm-market', 'Thursday’s Counter', 'Commerce', 'Oral history · Edited interview', [
    'Interviewer: You said the move indoors killed the market. There are twice as many stalls now. What exactly disappeared?',
    'Bell: I said it killed Thursday’s market. My aunt could bring her basket of chipped plates on the bus and put them beside the vegetables. The stallholder sold them if anybody asked, and kept a plate if she liked it. I don’t think my aunt ever paid rent. She wasn’t running a small shop. Some weeks she didn’t come at all. The new hall is good for people who run shops. They can leave their scales there and their paper bags don’t blow away.',
    'Interviewer: Couldn’t your aunt simply sell to one of the hall traders?',
    'Bell: Of course; and one of them could look at the basket and make her an offer. She seemed to like handing a plate to someone who was buying it. Once I saw her turn down a good offer for six cups, sell two in the afternoon and take the others home. That made no sense as a way of clearing a cupboard. She did not, at any rate, spend the Thursday at her cupboard.',
    'Editor’s note: A later survey records an increase in total sales following the relocation. Its questionnaire was sent to the holders of annual stall licences. It did not ask whether activities that generated no licence fee had increased or decreased. Bell’s recollection cannot supply a count of these activities either. Its value is to put a name to something the survey did not define.',
  ], [
    [1, 'Inference', 5, 'Which claim does the editor accept?', 'The survey supplies information about sales but not about unlicensed activity.', 1, [
      ['There were more informal sellers after the move.', 'Neither the editorial note nor the interview supplies a count.'],
      ['The survey found higher total sales after the move.', 'The note states this without treating it as a complete account of the market.'],
      ['The survey interviewed everyone who ever used the old market.', 'It went to annual licence holders.'],
      ['Bell remarks that the hall is unsuitable for established shopkeepers.', 'Bell identifies advantages for them.'],
    ]],
    [4, 'Tone & Attitude', 2, 'What attitude does Bell express towards the new hall?', 'Bell recognises its advantages for regular traders while distinguishing a different loss.', 2, [
      ['Unqualified resentment of its permanent traders.', 'Bell grants the hall’s benefits to precisely that group.'],
      ['Enthusiasm for replacing every irregular stall with a regular shop.', 'Bell is explaining what disappeared when arrangements changed.'],
      ['Qualified approval for a purpose different from the one the aunt valued.', 'The hall solves problems the aunt did not need solved.'],
      ['Indifference to how any new traders use the space.', 'Bell gives concrete examples of why the space suits them.'],
    ]],
    [4, 'Structure & Evidence', 5, 'How does the note use the interview alongside the survey?', 'It uses the anecdote to identify a missing category, not to estimate its size.', 3, [
      ['It treats the interview as a complete corrective count of informal traders.', 'The editor expressly denies it supplies a count.'],
      ['It uses the survey to verify the price of the aunt’s cups.', 'The survey concerns licensed sellers after relocation.'],
      ['It rejects the recorded sales increase on the strength of one recollection.', 'The note distinguishes the measures rather than rejecting the sales result.'],
      ['It identifies an activity whose prevalence neither source measures.', 'Bell gives the activity a name and the note sets limits on both accounts.'],
    ]],
    [5, 'Main Argument', 5, 'What shared distinction emerges from the interview and the note?', 'Commercial growth is compatible with the disappearance of a different use of the market.', 0, [
      ['A market can improve as a place for licensed trade and lose an informal social function.', 'The interview and note allow both outcomes at once.'],
      ['Increased sales demonstrate that relationships between traders have improved.', 'Sales data do not measure that.'],
      ['Informal exchange is preferable because it always produces more money.', 'Bell’s anecdote points away from straightforward income maximisation.'],
      ['Only a person who paid a licence fee had a reason to visit the market.', 'The aunt participated without paying regular rent.'],
    ]],
  ]),
  passage('lm-switch', 'The Switch on the Landing', 'Technology', 'Design critique · Domestic automation', [
    'The automatic landing light in the trial house comes on when someone climbs the stairs after dark. If the person stops just below the top step to call down to someone in the kitchen, the light sometimes goes out. The supplier says the system is correct: it is intended to detect motion, and a person who remains still has stopped moving. Nobody at the trial thinks this statement false. What several occupants question is the relevance of its being true.',
    'The obvious suggestion is to buy a better sensor. A sensor that detects breathing might solve the problem on the stairs. It would not solve the difficulty of a resident who wants the landing to remain dark so that light does not reach an open bedroom door. Here the problem is not faulty detection. It is that being present is generally a poor way to issue a command. A body does not carry a light switch’s vocabulary of yes and no.',
    'In the second house the sensor was retained, but a button let occupants stop it initiating another change for an hour. This introduced a minor problem of its own. People forgot they had used the button and assumed the system had broken. Giving them a visible indication of the setting helped. The change was not a return to fully manual control. It made the relationship between automatic operation and an intentional exception easier to discover.',
  ], [
    [3, 'Inference', 1, 'Why does the writer say nobody thinks the supplier’s statement false?', 'The residents dispute the suitability of the detection rule, not the report that it detected motion correctly.', 3, [
      ['They had already chosen to switch the light off.', 'The example describes an unwanted loss of light.'],
      ['They had not been told how the light was meant to operate.', 'The supplier expressly tells them.'],
      ['They could not agree on whether anyone was present on the steps.', 'The example assumes someone was there.'],
      ['They could accept the sensor’s report and still reject the action taken on the basis of it.', 'Correct motion detection is not the same as providing light when wanted.'],
    ]],
    [5, 'Assumption & Flaw', 2, 'What assumption does the bedroom example challenge?', 'Perfect knowledge of occupancy does not disclose the occupant’s preferred lighting.', 0, [
      ['That a more accurate indication of someone’s presence would determine what the light ought to do.', 'The resident is present but does not want light.'],
      ['That hall lights are normally brighter than bedroom lights.', 'No comparison of brightness is made.'],
      ['That an open door allows light to pass through.', 'The example relies on this, rather than challenging it.'],
      ['That a resident is capable of remaining still.', 'The second example concerns what is wanted, not how still the resident is.'],
    ]],
    [3, 'Structure & Evidence', 3, 'Why is it relevant that people forgot using the button?', 'The episode shows that an override needs to be intelligible after it is activated.', 2, [
      ['It proves automatic control should be abolished.', 'The second house retains it.'],
      ['It suggests occupants preferred the first version of the light.', 'There is no such comparison of preferences.'],
      ['It explains why the designers made the state of the override visible.', 'Mistaking an active setting for failure was the problem visibility helped solve.'],
      ['It shows the override’s one-hour duration was never observed.', 'Forgetting the setting says nothing about whether it expired on time.'],
    ], 'Challenging'],
  ]),
  passage('lm-map', 'A Map with Two Dates', 'Geography', 'Magazine essay · Public history', [
    'The harbour map hanging in the ferry terminal gives two dates. In small print comes the survey date; below it, in red, is the date on which the harbour authority stopped maintaining the eastern steps. A visitor can use the map to find the steps, which are still there. What the visitor ought not to infer is that someone will replace a missing handrail. At the meeting where the new map was approved, one councillor objected that a public map should record what exists, not serve as a catalogue of things the council has declined to do.',
    'It is tempting to agree with him, particularly if one thinks of a map as a photograph with names printed on it. But the blue lines denoting ferry routes are not visible on the water. Neither is the boundary beyond which the authority no longer dredges. These lines tell a traveller what she may reasonably expect, not simply what a surveyor could detect. A map which retains an approach channel in blue thirty years after dredging ends may be an accurate record of the survey and a poor guide to making landfall.',
    'The maintenance date is not always useful. A child following the old shoreline in a history lesson gets nothing from it. And there is a danger in treating availability as a permanent property: if a staircase is closed for a week it does not follow that it should disappear for a generation. The ferry map marks a withdrawal of responsibility rather than reporting each week’s defects. That distinction is more easily printed in red than defended in a budget meeting.',
    'The choice need not be between a neutral map and a tendentious one. A series of instructions masquerading as geography would be as misleading as a survey passed off as current advice. The two dates do not remove the mapmaker’s judgement. They give the reader a way of identifying where that judgement begins.',
  ], [
    [2, 'Structure & Evidence', 2, 'Why does the author mention dredging?', 'Dredging shows how a map can convey an expectation about continuing human activity.', 2, [
      ['To explain what made an older survey inaccurate.', 'The passage allows that the older survey was accurate.'],
      ['To distinguish ferry routes from coastal boundaries.', 'Both examples illustrate invisible arrangements.'],
      ['To illustrate information that cannot be read from physical features alone.', 'The boundary marks where maintenance can be expected.'],
      ['To show that maps increasingly depict temporary hazards.', 'The example concerns an ongoing responsibility, not the frequency of warnings.'],
    ]],
    [5, 'Inference', 3, 'Which change would be least analogous to printing the second date?', 'The second date denotes the end of an obligation, not a transient fault.', 0, [
      ['Adding a symbol for a light that is out until tomorrow.', 'This reports a brief defect, like the closure distinguished in paragraph 3.'],
      ['Dating the end of routine safety checks at a landing.', 'This communicates a change in responsibility.'],
      ['Marking where a public path stops being regularly cleared.', 'This sets a boundary to ongoing maintenance.'],
      ['Dating the withdrawal of a seasonal guarantee of access.', 'A withdrawal of a guarantee changes the reader’s expectations.'],
    ], 'Challenging'],
    [3, 'Tone & Attitude', 3, 'What is the effect of the remark about the budget meeting?', 'It quietly contrasts the clarity of the label with the difficulty of defending the underlying decision.', 3, [
      ['It accuses the councillor of opposing all spending.', 'No wider spending position is attributed to him.'],
      ['It suggests that colours make the financial data hard to read.', 'The colour marks the maintenance date; there are no figures to read.'],
      ['It expresses relief that finances need not be discussed.', 'The contrast does not suggest that scrutiny can be avoided.'],
      ['It wryly acknowledges that an easily recorded decision can be politically difficult.', 'Printing the change is easier than defending it.'],
    ]],
    [3, 'Main Argument', 4, 'Which statement best captures the author’s position?', 'The author values separating physical description from information about what institutions provide.', 1, [
      ['Maps should record past arrangements instead of giving advice.', 'The passage gives good reasons to include current practical information.'],
      ['Maps can help readers by distinguishing what exists from what they can rely on.', 'The two dates make description and continuing responsibility separately legible.'],
      ['Public authorities should preserve every feature shown on their maps.', 'The author argues for clearer information, not perpetual maintenance.'],
      ['Maps become neutral if their information is dated.', 'The final paragraph expressly denies that judgement disappears.'],
    ]],
  ]),
  passage('lm-rehearsal', 'An Audience of Six', 'Education', 'Reported feature · Music instruction', [
    'At the last Thursday rehearsal of term, six parents sat in the middle of an otherwise empty hall. They had been asked not to clap, because the conductor wanted to know whether the players could start the next movement without waiting for applause to stop. The first movement went well. Then the players put their instruments down and watched the parents, who obediently sat on their hands. In the end the conductor had to raise her baton twice. Later she explained that the children were not waiting for noise. They were waiting for a point at which the noise they expected would have finished.',
    'The school had invited an audience because rehearsing in an empty hall seemed too easy. Now the conductor wondered which difficulty they had succeeded in introducing. During the concert the parents would probably clap in the wrong place. But if they did, the players could respond to a signal they understood. The peculiar Thursday difficulty depended on six adults behaving more carefully than any real audience would. Nor could it have arisen in the usual empty rehearsal: the players generally turned the page and carried on.',
    'This does not mean it was a bad rehearsal. The children discovered a habit which would otherwise have remained invisible: they had made a decision about when to begin depend on people who were not taking part in the decision. On Friday the conductor told them to watch for the baton, whether the room went quiet at once or never got quiet at all. As a test of how they would play on Saturday, Thursday had been less successful than the staff hoped. As a way of deciding what to teach on Friday, it was unusually precise.',
  ], [
    [2, 'Inference', 1, 'What best explains the hesitation?', 'The players anticipated a social cue that the silent parents could not provide.', 1, [
      ['They interpreted silence as disapproval of the performance.', 'There is no suggestion they assessed the audience’s opinion.'],
      ['They were waiting for the end of an event that had not happened.', 'They had anticipated applause and used its completion as a cue.'],
      ['They had not learnt the first notes of the next movement.', 'They normally continued in the empty hall.'],
      ['They mistook the conductor’s first signal for the end of rehearsal.', 'The account traces the hesitation to watching the audience.'],
    ]],
    [4, 'Structure & Evidence', 2, 'What is the function of the comparison with the empty rehearsal?', 'The contrast isolates the unusual conditions that produced the hesitation.', 3, [
      ['It shows that an empty hall improves the quality of the first movement.', 'Nothing compares musical quality across rooms.'],
      ['It establishes that the concert will be easier than either rehearsal.', 'The concert introduces a different kind of interruption.'],
      ['It explains why the parents could not hear the conductor.', 'The comparison concerns the players’ response.'],
      ['It shows that the mere absence of applause was not enough to produce the problem.', 'There is also no applause in the empty rehearsal, but the players continue.'],
    ]],
    [5, 'Main Argument', 3, 'Which distinction does the writer make in the final paragraph?', 'A rehearsal can be weak as a prediction and strong as a diagnostic exercise.', 0, [
      ['Whether an exercise predicts performance and whether it reveals something worth teaching.', 'The same rehearsal did less well at the first job than the second.'],
      ['Whether players understand a conductor and whether parents hear the music.', 'Parents’ ability to hear is not at issue.'],
      ['Whether practice conditions should be easy or consistently more difficult than performance.', 'Difficulty alone is not the criterion being proposed.'],
      ['Whether anticipation is useful in music and whether it is useful in conversation.', 'Only the rehearsal and concert are compared.'],
    ]],
  ]),
  passage('lm-glass', 'The Crate of Green Glass', 'Archaeology', 'Field report · Material culture', [
    'The fragments in the crate are light green, thick enough to suggest a vessel rather than a pane, and too fragmentary to yield a convincing outline. Forty years ago a catalogue assigned them to a single medicinal bottle found beside the warehouse door. That description is the source of a familiar local story: sailors returning from the salt marshes once bought a remedy here. The story is repeated in a guide to the quay, although the same guide has nothing to say about the crate.',
    'The accession ledger gives us a reason to be cautious. It records the delivery on one line, but counts packages rather than objects. The paper wrapped around the fragments has three distinct fold patterns. This does not establish three vessels; a single bottle could have been packed in several parcels. It does mean that treating the line in the ledger as a count of bottles is unjustified. Moreover, the word “medicinal” is in a later hand. It first appears when the museum asked its volunteers to divide the glass collection into household, trade and medical material.',
    'Would it be better to remove the sailors from the exhibition? As a claim about the warehouse, their purchase has no good support. As a claim about what happened after the discovery, their story is unusually well attested. Visitors have sent in photographs of family outings in which guides are pointing to the doorway and, in one case, holding up a bottle borrowed from a tea shop. The photographs say little about commerce on the old quay. They tell us what visitors came expecting to see.',
    'The proposed label will therefore keep the episode, but not in the section headed “Warehouse trade”. A museum does not discharge its obligations by quietly replacing a confident claim with an empty space. It can show how a history acquired that confidence, and what kinds of evidence would be needed before the claim could be restored.',
  ], [
    [3, 'Assumption & Flaw', 2, 'What unwarranted step connects the ledger to the old catalogue?', 'The catalogue treats one accession line as proof of one physical vessel.', 3, [
      ['Using the date of delivery to date the glass manufacture.', 'The author does not say that manufacture was dated from delivery.'],
      ['Treating the volunteer classification as an ownership record.', 'The order of ownership is not the problem.'],
      ['Taking the differences in wrappers as proof they were packed separately.', 'The old description predates this observation.'],
      ['Reading a record of packaging as a count of the objects packed.', 'The ledger concerns packages, not an inventory of objects.'],
    ]],
    [4, 'Inference', 2, 'What can the author infer from the three fold patterns?', 'They undermine confidence in a simplistic reading without fixing the number of objects.', 2, [
      ['Exactly three bottles were recovered.', 'There is no one-to-one link between wrappers and vessels.'],
      ['The fragments came from several places.', 'The wrappers do not identify different find locations.'],
      ['The fragments could have belonged to one bottle despite being differently wrapped.', 'The author explicitly allows separate packaging for one vessel.'],
      ['The later catalogue had less information than the accession ledger.', 'The later volunteer classification is extra information of a different kind.'],
    ], 'Challenging'],
    [1, 'Structure & Evidence', 3, 'What do the visitors’ photographs substantiate?', 'The photographs document the story’s later public circulation rather than ancient trade.', 0, [
      ['The existence of a guided account of the doorway.', 'The photographs depict guides presenting the site to visitors.'],
      ['The presence of a remedy seller at the warehouse.', 'They are records of modern visits, not former trade.'],
      ['The original form of the green vessel.', 'The displayed bottle was borrowed from a tea shop.'],
      ['The date on which the label was first written.', 'They do not date the original act of cataloguing.'],
    ]],
    [4, 'Main Argument', 4, 'On what basis does the author defend keeping the episode in the exhibition?', 'Evidentially unsupported history can itself have a documentable history.', 1, [
      ['Longstanding local beliefs should override inconclusive records.', 'The proposed label distinguishes belief from historical evidence.'],
      ['The origin and circulation of an unsupported claim are worth explaining.', 'The history of the story can be exhibited honestly on its own terms.'],
      ['Its more questionable details can be removed without changing its role.', 'The author proposes moving the episode to a different subject area.'],
      ['Museum visitors should decide for themselves whether purchases occurred.', 'The author makes a positive judgement that the claim lacks support.'],
    ]],
  ]),
  passage('lm-wait', 'The Queue That Wasn’t There', 'Public services', 'Audit note · Administrative evidence', [
    'After the benefits office introduced appointment booking, its waiting room was usually empty. The contractor counted the change as a reduction in waiting time and provided photographs to demonstrate it. In one respect the photographs were quite convincing. The room formerly held around forty people before lunch; on the morning of our visit there were two. One was fixing a hinge. Staff also confirmed a genuine benefit: people no longer had to spend a morning in the building simply to keep their place.',
    'We asked the office to show us the earliest available appointment. It offered a date nineteen days away. Its old records included the time people arrived and the time they were called to a desk. The new records began when they checked in for appointments. In both systems the contractor could calculate a figure called “average wait”; the clock started at different points. We cannot convert one figure into the other. The earlier system did not record, for example, how many people had planned to visit on Monday but postponed the trip until Thursday on hearing about the queue.',
    'The distinction matters because a person waiting at home is free to do some things a person in a queue cannot do, but may still be unable to do things for which they need the decision. We recommend reporting two intervals separately: time before an available appointment and time spent on the premises. That would not tell the office which system to use. It would remove the invitation to settle the question by counting chairs.',
  ], [
    [4, 'Assumption & Flaw', 2, 'What would have to be comparable for the contractor’s figures to support its conclusion?', 'The same term is being used for differently bounded intervals.', 0, [
      ['The stages at which the measured waiting interval begins.', 'The old clock begins at arrival, the new one at appointment check-in.'],
      ['The number of desks visible in the photographs.', 'Desk count is not what defines the waiting-time measure.'],
      ['The number of appointments placed on each day’s schedule.', 'Equal daily bookings would not make the waiting measures equivalent.'],
      ['The cost of the two record systems.', 'Cost is irrelevant to whether the same thing is timed.'],
    ]],
    [3, 'Inference', 2, 'Why can the auditors not use the old records to reconstruct a pre-visit wait?', 'The old logs contain no information about some people’s decisions before arrival.', 2, [
      ['Arrival times were less precise than appointment times.', 'The issue is an unrecorded interval, not rounding.'],
      ['The office used a different contractor before booking began.', 'A change of contractor is not stated.'],
      ['The records omit people’s earlier intentions and postponements.', 'The example of a planned Monday visit makes the gap concrete.'],
      ['Auditors cannot tell when visitors were called to the desk.', 'The old records explicitly include that time.'],
    ]],
    [3, 'Tone & Attitude', 3, 'How does the phrase “counting chairs” characterise the dispute?', 'It reduces the contractor’s argument to the feature it can show, not the outcome at issue.', 1, [
      ['It implies the contractor has falsified the photographs.', 'The auditors accept that the room is emptier.'],
      ['It gently mocks the substitution of visible occupancy for a wider measure.', 'Empty seats are easier to see than delays elsewhere.'],
      ['It suggests counting visitors is too costly to continue.', 'The criticism is evidential, not financial.'],
      ['It concedes that the important change is physical comfort.', 'Comfort does not settle the question of delay.'],
    ]],
  ]),
];
