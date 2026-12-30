MINDSCAPE CHRISTMAS CAMP - AR PAGES (Day 1: Bluro's Invisible Christmas)

What is inside
  index.html   menu page (open this first)
  gifts.html   Colour Magic Gifts (code in colour-magic.js). The child colours a gift page, then scans it:
               the 3D gift appears on the drawing and takes the child's colours (read for 2.5 s, then kept).
               Play with the on-screen buttons (star = its own trick, note = dance, heart = hearts,
               palette = read the colours again, - / + = toy size) or the 3 magic buttons printed on the page
               (put a finger on one). Two different pages side by side: a magic star flies between the toys.
               Digital colouring (paint.js): the yellow brush above the toy opens paint mode. The toy stays still in the
               middle, turns white; pick a crayon, tap a part to fill it, swipe to turn it. Undo, all white, my paper
               colours, green tick = done. Painted colours stay on that page until the palette button reads the paper again.
               Snowman card 63 (fun.js) shows its own 3 buttons: hold the microphone = talk, he repeats it in a squeaky
               voice (mic open only while the button is held, voice kept in memory just to play it back); sun/snow = melt
               and build (one button); snowball = snowball fight (taps throw; hits knock the hat off, spin the carrot or
               make him wobble; after 3 hits he throws one back and it splats on the screen: rub it off with a finger; the X ends
               it). A counter shows the hits and the record of this iPad; snow sticks on him where he is hit; after 3 hits he
               sometimes jumps out of the way; every 5 hits a surprise (he dances, "snow monster", a snowstorm, champion).
               Tree card 47 (fun.js + fun2.js): it has a face (blinks, looks at your finger); a tap tickles it and hangs an
               ornament, the 8th is golden and the tree dances; pencil = draw an ornament on a round pad, it hangs on the
               tree; music note = 5 big colour buttons, Jingle Bells: press the blinking colour (the light of that colour
               blinks on the tree too, a wrong colour goes boing), then the tree plays the rest; star = star catcher:
               30 s of falling stars, tap them, every 10 light the big star, counter + record of this iPad.
               Gift card 59 (fun.js + fun2.js): it has eyes and a tongue; pencil = draw your Christmas wish, the next tap
               opens the gift, the drawing rises out of the box and flies off to Santa; running gift = catch me with a
               timer (record = fastest), it hops away 3-5 times sticking out its tongue, gets tired, then is caught and
               opens; 3 gifts = find the real gift: a star goes in the real one, they shuffle (faster each round), tap
               the real one (counter + record); about 1 surprise in 4 is a jack-in-the-box (Bluro on a spring). Snowman + tree + gift cards seen
               together = a Christmas party (Jingle Bells, the snowman dances, the lights flash, the gift bounces).
               Demo cards: snowman 63 = melts, then built again ball by ball; tree 47 = each tap
               hangs an ornament, the 8th lights the star, the next tap starts again; gift 59 = shake the iPad (Safari asks
               once for the motion sensor when you press Let's go), tap = opens with a different surprise each time.
               Only the 8 colouring codes and the demo cards 63, 47, 59 show a toy; any other code shows nothing.
               Colouring pages (pages.js): each page has its own game button next to the palette (the X stops it), with a
               counter and a record of this iPad, and funny details when nobody plays:
                 snowman 42 = Hot or cold? (tap only the cold things; 3 hot ones melt him; 30 s); blinks, "Brrr!" when
                   tapped, snow lands on his hat until he sneezes it off
                 gift 48 = What was inside? (remember the toys, find the one that was NOT in the gift; one more toy each
                   level) and Balloon pop (30 s; gold = 2 points, the grey rain cloud = -1); the lid peeks open with eyes
                   inside, it hops and says "Open me!"
                 teddy 5 = Tickle me (10 s, tap his tummy fast, the laugh meter fills); blinks, falls asleep, tap wakes him
                 ball 10 = Keep it up (tap the ball before it touches the ground); gets dizzy after a spin, hops by itself
                 drum 17 = Copy my rhythm (listen, count, tap the same number of beats); the sticks play by themselves
                 train 12 = Stop at the station (5 trains, tap to brake on the yellow line, up to 3 stars each); a driver who
                   waves, toots now and then
                 rocket 36 = Fuel and blast off (tap fast for 8 s; more fuel = clouds, space, the Moon, Mars, the stars); an
                   astronaut looks out of the window, it rumbles
                 star 21 = Connect the stars (tap 1, 2, 3... for a diamond, a house and a Christmas tree; fastest time);
                   twinkles, gets sleepy
               During a game the paper buttons and friends mode wait. Teacher: hold Bluro's head for 3 seconds to clear
               all the records on this iPad ("All the records are cleared!").
  hunt.html    Find the Lost Magic: treasure hunt with 6 stations and a tree finale
  Printing: Mindscape - Day1_AR_Markers.docx (demo cards, 8 colouring pages, hunt cards). Print at 100%.
  clues/       put photos of your hiding places here (clue1.jpg ... clue6.jpg)
  lib/, data/  A-Frame 1.4.2, AR.js 3.4.8 and the camera file, so nothing loads from other sites

Put it online (the iPad camera only works on HTTPS)
  1. Upload the whole folder to a GitHub repository and turn on GitHub Pages
     (or any HTTPS hosting you already use).
  2. On each iPad: Settings > Apps > Safari > Camera > Allow (older iPads: Settings > Safari > Camera).
  3. Open the page in Safari and add it to the Home Screen.

Hunt set-up (do this the day before)
  1. Print hunt cards 1-6 and the tree card. Hide the 6 cards in rooms an instructor can see
     (no stairs, corridors, toilets or kitchen), each next to a clear landmark (the red chair, the door...).
     Stick the tree card on the Christmas tree.
  2. Take a photo of each hiding place and of the tree with the iPad
     (Settings > Camera > Formats > Most Compatible, so photos are JPG). No children or names in the photos: the site is public.
     Rename them clue1.jpg ... clue6.jpg (clue1 = where Station 1 is hidden, etc.) and tree.jpg, about 1200 px wide,
     and upload them to the clues folder.
  3. The hunt is a circle: each station shows the photo of the next one (Station 6 shows Station 1).
     Give each team a start card (print pack) and walk them to their first station: Team A Station 1, Team B Station 3,
     Team C Station 5, Team D Station 2, Team E Station 4, Team F Station 6. Send teams off 1 minute apart.
     When a team has all 6 pieces, any station sends them to the tree.
  4. One iPad per team of 3-4 (roles: Scanner, Spotter, Tapper; swap at every station).
     Teacher reset between groups: open hunt.html?reset, or press and hold Bluro's head for 3 seconds.

Codes used
  Demo cards: 63 snowman, 47 tree, 59 dancing gift
  Gift recipes: 5 teddy, 12 train, 36 rocket, 17 drum, 10 ball, 21 star, 48 gift box, 42 snowman
  Any other code = a surprise; a blank card (code 0) = an empty box
  Hunt: stations 7, 14, 28, 50, 57, 61; tree finale 62
  To change a model or a code, edit the lists at the top of gifts.html / hunt.html.
