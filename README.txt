MINDSCAPE CHRISTMAS CAMP - AR PAGES (Day 1: Bluro's Invisible Christmas)

What is inside
  index.html   menu page (open this first)
  gifts.html   Colour Magic Gifts (code in colour-magic.js). A child colours a gift on a colouring page while the iPad watches:
               the 3D gift sits on the drawing, grey and asleep (Zzz). Each coloured part lights up in the child's colour;
               when (almost) every part is coloured the gift wakes up and dances. Then the 3 magic buttons printed on the
               page work: put a finger on the star (its own trick), the note (dance) or the heart (hearts). Two different
               pages side by side: a magic star flies between the two toys. A page out of view for 20 s falls asleep
               again (next child). Teacher: hold Bluro's head 3 s to wake every toy in view. Demo cards 63, 47, 59.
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
