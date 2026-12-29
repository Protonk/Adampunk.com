---
layout: ../layouts/SiteLayout.astro
title: Fix your bearing in the hurricane
description: How much can you know about a system from the outside, and how much of the answer did you put there yourself?
---

# Adam Hyland

I’m interested in what you can know about a system from the outside, what you have to build to find out, and how much of the answer you put there yourself.

We trust machines that lie to us every day, about the big things and the small, and we’re often right to do so—but should we?

<nav aria-label="Contents">
  <p><strong>Open work</strong><br>
    <a href="#policywitness">PolicyWitness</a>&nbsp;·
    <a href="#visualizations">Visualizations</a>&nbsp;·
    <a href="#fluid-dynamics">Fluid Dynamics</a>&nbsp;·
    <a href="#mathematics">Mathematics</a>&nbsp;·
    <a href="#applied-mathematics">Applied Mathematics</a>&nbsp;·
    <a href="#experiments-in-project-management">Project management</a>&nbsp;·
    <a href="#fixture-driven-design">Fixture-driven design</a>
  </p>
  <p><strong>Research and other work</strong><br>
    <a href="#computer-arithmetic">Computer arithmetic</a>&nbsp;·
    <a href="#interpretability-and-robustness-of-large-language-models">Machine learning</a>&nbsp;·
    <a href="#ai-image-generation">Image generation</a>&nbsp;·
    <a href="#teaching">Teaching</a>&nbsp;·
    <a href="#peer-reviewed-publications">Publications</a>
  </p>
  <p><strong>Elsewhere</strong><br>
    <a href="#hire-me">Hire me</a>&nbsp;·
    <a href="#miscellany">Miscellany</a>&nbsp;·
    <a href="https://github.com/Protonk">GitHub</a>&nbsp;·
    <a href="mailto:adam@adampunk.com">Email</a>
  </p>
</nav>

---

<div id="current-projects"></div>

## Open work

My current jam is treating mathematics like software and vice versa.

### PolicyWitness

You ask macOS whether a sandboxed process can open a file. It says no. You have the process try. It fails.

*Did the sandbox stop it?*

[PolicyWitness](https://github.com/Protonk/PolicyWitness) is an instrument I built to investigate questions like this. It applies sandbox policies to disposable processes, obtains predictions about their behavior, has them attempt operations, and puts the evidence together in a single record you can inspect.

I also had to get a process to tell me what happened after I’d forbidden it from communicating.

[Download PolicyWitness](https://github.com/Protonk/PolicyWitness/releases) · [Architecture tour](https://github.com/Protonk/PolicyWitness/blob/main/docs/ARCHITECTURE.md) · [Source](https://github.com/Protonk/PolicyWitness)

### Visualizations

#### [Chess](/chess/)

*Can I bluff you in chess?*

I’ll show you every piece on the board. Pick a piece to take and I’ll draw you every way the next three moves can go. How far ahead have I looked?

#### [Lightning](/lightning/)

*Did ole Ben Franklin really need that key?*

At home he rigged up an iron rod and two bells. Sometimes a flash of lightning set the bells ringing. Sometimes it shut them up.

#### [The Unbabelable Eight](/bee/)

*What if you’d gotten somebody else’s word?*

In 2019, 565 spellers went to the Scripps National Spelling Bee. Eight of them won. There are 40,320 ways to deal out those last eight words. Pick one.

### Fluid Dynamics

#### [Toromi](https://github.com/Protonk/toromi)

*How much can a finite calculation tell you about whether a fluid will behave itself forever?*

For the three-dimensional, periodic, unforced Navier–Stokes equations, I construct a quantity that’s positive exactly when a strong solution exists for all time. Finite Fourier calculations give certified upper and lower bounds on that quantity. The accompanying proof library lets you bring your own initial conditions and comparison fields.

[Read the paper](https://github.com/Protonk/toromi/blob/main/paper/lifetime-observable.pdf) · [Proof library](https://github.com/Protonk/toromi/blob/main/LIBRARY.md) · [One thread](https://protonk.github.io/toromi/)

#### [A pulso](https://protonk.github.io/a-pulso/)

*Where’d you get those initial conditions?*

You stir the water. The instant you stop, I hand Toromi the velocity field you’ve left behind. In *A pulso* I work out how much you can change the number I get back by changing one of your earlier strokes.

I’ve made a little pool for you to try something in. Can you spill water with two strokes, neither of which would spill a drop on its own?

[Read the paper](https://github.com/Protonk/a-pulso/blob/main/paper/A-PULSO.pdf) · [Proof library](https://github.com/Protonk/a-pulso/tree/main/APulso) · [Play in the pool](https://protonk.github.io/a-pulso/freeboard/)

#### [Red Sky](https://protonk.github.io/redsky/)

*Why can it take a long time to appreciate light that arrives simultaneously?*

I build a moving painting by slowing down light and transporting oil nanoliter by nanoliter. No AI generation involved.

#### [ordinary](https://protonk.github.io/ordinary/)

*Anyone ever tell you glass was a fluid? A crystal?*

Maybe some smarty-pants called it an “amorphous solid” and behaved like one under further questioning. Here we may take a look and see that glass contains fluid and crystal in every history and carries both potentials in every future. Have a seat—could take a while.

### Mathematics

#### [Landfall](https://github.com/Protonk/landfall)

Draw a circle with 24 marks. I start at four, take two forward steps, pass zero once, and finish at eight. You know exactly how far I went. *Were my steps equal?*

*Landfall* is a book of seven papers about what someone else can work out from the marks you leave. Bring a pencil. A friend helps.

[Read the book](https://github.com/Protonk/landfall/blob/main/papers/book/LANDFALL.pdf) · [Introduction](https://github.com/Protonk/landfall/blob/main/papers/book/introduction.md) · [Formal proofs](https://github.com/Protonk/landfall/blob/main/papers/book/library.md)

#### [BIDDER](https://github.com/Protonk/BIDDER)

*If we took the odd numbers away, what of the remains would we call prime?*

George Parker Bidder could calculate logarithms in his head. I got interested in how much unique factorization allowed him to forget. So I took it away. I have a numerical interferometer and a [cabinet of wonders](https://github.com/Protonk/BIDDER/blob/main/wonders/INDEX.md) to show for it.

#### [Underhand](https://github.com/Protonk/underhand)

*Are we coming or going? Does the universe have an end?*

We thought we had pretty definite answers to those questions, but look closely and you’ll see the weight of a signed zero magnified so preposterously that in some calculations it goes off with a bang.

Tell you what. I’ll give you infinite time and a deterministic universe. To take advantage of this with *absolute* certainty, *One Bit Is All You Need, And You Ain’t Got It*.

[Read the paper](https://github.com/Protonk/underhand/blob/main/paper/one-bit-is-all-you-need-and-you-aint-got-it.pdf) · [Proof library](https://github.com/Protonk/underhand/blob/main/LIBRARY.md) · [Forays](https://github.com/Protonk/underhand/blob/main/forays/README.md)

#### [Martingale](https://github.com/Protonk/Martingale)

*What happens if a computer program is allowed to read proofs about itself and change its behavior accordingly?*

In *the master’s tools?* I investigate the relationship between computation, description, and proof. Assuming ZFC is consistent, I construct a program that decides graph three-colourability on every standard input, yet ZFC can prove neither that the language so presented belongs to P nor that it lies outside P.

We treat P ≠ NP as an open question today, and we will tomorrow. I think you can make up your mind [in three minutes](https://github.com/Protonk/swirl/blob/main/papers/three-minutes-exactly/three-minutes-exactly.pdf), exactly.

[Read the book](https://github.com/Protonk/Martingale/blob/main/paper/the-masters-tools.pdf) · [Where the argument stands](https://github.com/Protonk/Martingale/blob/main/STATUS.md)

### Applied Mathematics

#### [Dovetail](https://github.com/Protonk/Dovetail)

*On Friday I proved that you’d finished on Tuesday. What were you doing on Wednesday?*

Alice is counting up. Bob is counting down. Both are investigating an elliptic curve. Neither knows when they’ve finished.

I’ve made a detective game out of this. You get the evidence one page at a time. You can change your mind as often as you like, but you have to leave your earlier answers legible.

[Play the detective game](https://github.com/Protonk/Dovetail/blob/main/onboarding/README.md#which-return) · [When May I Stop?](https://github.com/Protonk/Dovetail/blob/main/paper/when-may-i-stop.pdf) · [Seven Beats](https://protonk.github.io/Dovetail/)

### Experiments in project management

I like project management. I also like experimenting with project management, an activity considerably easier to undertake now that I can subject a computer to my managerial innovations.

I write quite a bit of software with, via, because of and despite AI agents. My preferred managerial posture toward them is one of *ruthless nonchalance*.

Suppose I send two agents off to investigate a problem. They return with the same answer. I check. They’re right.

What did I send the second one for?

There are a remarkable number of ways for two broken instruments to agree. Which one happened just now? I don’t know. Do you?

#### [Stewart](https://github.com/Protonk/stewart)

*Make it **just** so*

“Can you look into this and get back to me?” is a sophisticated piece of organizational technology.

Stewart is an experimental service for commissioning inquiries from AI agents. You supply a question, a selection of materials, a form for the answer, and limits on the investigation. Stewart preserves the commission, equips an auditor to investigate it, and sees to it that you get the answer the auditor actually gave.

You can commission an auditor to figure out what question you ought to be asking and then investigate it.

[Worked examples](https://github.com/Protonk/stewart/tree/main/examples/questions) · [Design](https://github.com/Protonk/stewart/blob/main/DESIGN.md) · [Releases](https://github.com/Protonk/stewart/releases)

#### [Berman](https://github.com/Protonk/berman)

*Project management by correspondence.*

Suppose I interrupt you to ask you to keep an account of what you’re doing. What are you doing now?

Berman lets me correspond intermittently with a software agent. I can keep the account it gives me alongside a separate record of what I was able to observe.

Most days Berman does absolutely nothing. This is an important feature.

[How it works](https://github.com/Protonk/berman) · [Reading an episode](https://github.com/Protonk/berman/blob/main/docs/records.md) · [An example assignment](https://github.com/Protonk/berman/blob/main/src/berman/templates/note-taking.md)

#### [Robo Ludens](https://github.com/Protonk/roboludens)

*What do you have to forget to keep playing with somebody?*

I run a little school for machines. Borrow a piece of a classmate’s brain and you can find your way home 99.7% of the time. Borrow one from the classroom next door and your chances are about even. Who taught them the local custom?

Some of these machines helped me translate Roland Barthes’s [*The World Where We Wrestle*](https://github.com/Protonk/roboludens/blob/main/output/pdf/public/PUBLIC%20-%20The%20World%20Where%20We%20Wrestle.pdf).

### Fixture-driven design

#### [bricolage](https://github.com/Protonk/bricolage)

<figure class="fixtures">
  <div>
    <img src="/bricolage/ladybug.jpg" alt="A red ladybug on a green leaf" width="330" height="247" loading="lazy">
    <img src="/bricolage/hydrant.jpg" alt="A red fire hydrant with a green cap among weeds" width="250" height="333" loading="lazy">
    <img src="/bricolage/bridge.jpg" alt="A red covered bridge over a wooded stream" width="330" height="213" loading="lazy">
    <img src="/bricolage/bench.jpg" alt="A red bench between two hedges" width="250" height="334" loading="lazy">
  </div>
  <figcaption>What do a ladybug, a fire hydrant, a covered bridge and a park bench have in common?</figcaption>
  <details>
    <summary>Photograph credits</summary>
    <ul>
      <li><a href="https://commons.wikimedia.org/?curid=18106682">Ladybird on leaf</a> by Vook, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></li>
      <li><a href="https://commons.wikimedia.org/?curid=132665871">Fire hydrant in Ewing Township, New Jersey</a> by Famartin, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></li>
      <li><a href="https://commons.wikimedia.org/?curid=23364828">Neils Red Covered Bridge</a> by JERRYE &amp; ROY KLOTZ MD, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></li>
      <li><a href="https://commons.wikimedia.org/?curid=3451983">Eyrignac Manor, red bench</a> by TwoWings, public domain</li>
    </ul>
  </details>
</figure>

I have photographs of all four in a directory called [Red-Accents-in-Green](https://github.com/Protonk/bricolage/tree/main/Fixtures/Heaps/Similarity/Red-Accents-in-Green). I also have a collection of [puddle reflections](https://github.com/Protonk/bricolage/tree/main/Fixtures/Heaps/Similarity/Puddle-Inversions), a collection of hand axes, and a collection in which the University of Michigan’s card catalog rubs shoulders with the international shipping industry.

I’ve been experimenting with fixture-driven design for an image similarity system called *hazy*. At present hazy is a small collection of experiments. The apparatus for supplying it with things to look at is getting quite elaborate, but I’m committed to allowing folks to build it and build with it, brick by irregular brick.

bricolage lets me assemble a little world of images, hand it to a program, throw it away, and ask for another one. The program gets the images and knows nothing about my reasons for collecting them. If something interesting happens I can decide afterward to keep a record of that world, where its inhabitants came from, and who else might have been there.

I’m interested in what happens to the design of a system when its fixtures are easy come, easy go.

I have no idea yet how useful this will be.

[Fixture catalog](https://github.com/Protonk/bricolage/tree/main/Fixtures) · [How to draw a world](https://github.com/Protonk/bricolage/tree/main/Fixtures/Sampler) · [What a world contains](https://github.com/Protonk/bricolage/blob/main/WORLD.md)

---

## Research and other work

### Computer arithmetic

I’m interested in how arithmetic becomes infrastructure. People negotiate it, standardize it, embed it in libraries and interfaces, and eventually treat it as “just how computers work.” I like teaching the point where the math ends and the coordination begins.

* I was secretary of the **IEEE 754** study group and co-secretary of the working group from 2024–2026, governing binary and decimal floating point excluding the machine-learning formats covered under P3109.
* In 2009 I wrote the English Wikipedia article about the **fast inverse square root**. It accidentally became famous. I now maintain [0x5f37642f.com](https://0x5f37642f.com), a guided tour through the trick, its folklore, and what it reveals about floating-point arithmetic. I also maintain [frsrr](https://github.com/Protonk/frsrr), an R package that parallelizes and rigorously instruments those four lines of C.

### Interpretability and robustness of large language models

With [Ruoxi Shang](https://ruoxishang.com), I looked at what it means to treat LLMs as trustworthy interfaces to computing. In spring 2023 we taught *Interpreting Robustness* at the University of Washington, connecting interpretability and robustness across a literature that treated them separately.

### AI image generation

I like finding the promise, premise and limits of machine image generation by taking the systems literally—probing them with aberrant and adversarial prompts until their assumptions become visible. “Glitches” are often just the model telling you what it thinks you asked for.

* [Generative AI Glitch Art: Looking for meaning in all the wrong places](https://youtu.be/r-V-qqLJLF8) — talk for VCU’s Workshop on the Workshop, March 14, 2023.
* [Grappling with widespread machine image generation](/presentations/GATech-CS3001-generation.pdf) — slides for Georgia Tech CS3001, July 19, 2023.
* *Hands Are Hard* starts from a simple wager. One good way to understand a generator is to study where it fails *reliably*.

### Teaching

I love teaching.

Some of the tools we use in Information Visualization represent thousands upon thousands of person-hours of work. That’s a lot of concentrated history to encounter in one sitting. I try to get across to students that if they’re having a hard time with one of these things, it’s *not their fault*.

I think we do some of our best work, and a good deal of what we call *learning*, when we struggle with it together.

**Courses I taught at the University of Washington**

* HCDE 411 — Information Visualization (Undergraduate), Autumn 2022, then Spring 2023, Autumn 2023 and Winter 2024 with Murtaza Ali.
* HCDE 511 — Information Visualization (Masters), Winter 2023 with Murtaza Ali and Summer 2023 with Dr. Brock Craft.

### Peer-reviewed publications

* Perkins, K., Ghosh, S., Vera, J., Aragon, C., & Hyland, A. (2022). [The Persistence of Safety Silence: How Flight Deck Microcultures Influence the Efficacy of Crew Resource Management](https://doi.org/10.15394/ijaaa.2022.1728). *International Journal of Aviation, Aeronautics, and Aerospace*, 9(3).
* Keyes, Oscar K. and Hyland, Adam (2023). [Hands Are Hard: Unlearning How We Talk About Machine Learning in the Arts](https://digitalscholarship.unlv.edu/tradition_innovations/vol1/iss1/4/). *Tradition Innovations in Arts, Design, and Media Higher Education*, 1(1).
* Hyland, Adam and Ali, Murtaza (2024). [Tinker or Transfer? A Tale of Two Techniques in Teaching Visualization](https://arxiv.org/abs/2404.10967).
* Charlotte P. Lee and Adam Hyland (2025). [Floating Points](https://doi.org/10.1145/3744169.3744191). In Proceedings of the sixth decennial Aarhus conference: Computing X Crisis (AAR '25). ACM, 305–313.

---

## Hire me

I like problems that have survived several competent attempts to solve them.

I’m particularly fond of the ones where everybody got the same answer.

I thrive in environments where creativity, intelligence, and leadership are recognized as collective achievements.

If you’re putting AI agents to work on a substantial engineering or research problem, [I can help](mailto:adam@adampunk.com).

---

## Miscellany

[Missing on the net](/topics/missing) — documents that should be findable, but aren’t.

[It hath no bottom](/documents/it-hath-no-bottom-coda.pdf) — a dialogue about Euler’s identity, a deck of cards, a clock, and a penny.
