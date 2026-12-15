Goal:
The goal of this project is to create a web page deployable through github's free web hosting. The web page itself will be used as a vessel to give the eventual user's a gift, while taking advantage of a web page's flexibilty to enhance the experience. The page itself is meant to deliver an experience inspired by an "Adventure's Guild" from many fantasy media, allowing the user to "Register as an Adventurer" and "Accept quests".  The quests will be real-world activties, with rewards given out by the developer associated with the page upon completion. 

- The entire look and feel of the application should create as much of a feeling/show its inspiration from fantasy sources, creating as much of a fun experience for the user as possible. This is not a formal application; the goal is to create a fun and enjoyable experience for the user.  Things such as pop ups pretending to be dialog, as well as any other fun/engaging ideas, should be leveraged to create this experience for the user.
- Once registered, the user should have the ability to view thier "Active Quests", a "Quest Board" with "Available Quests" and "Completed Quests", and some equivalent of a Guild Registration Card which contains the amount of Guild Points they have obtained from completing quests.
- Accepting a quest should add it to the user's "Active Quests" view.
- All choices, quest completion, quest grabs, registration, etc. should be saved across sessions for the user. 
- Each quest should have:
    - A Name/Title of the quest
    - A description of the quest
    - A reward/completion description, including the amount of guild points the quest is worth upon completion. 
    - up to two pre-reqs; One is to have completed specific quests (Quest B only available when Quest A is done, etc.), the other is to have accumulated a certain amount of Guild Points from completing quests.
    - Quests that do not have thier pre-reqs met should not be displayed to the user.  This allows the user to unlock and view additional quests as they complete the initial ones. 
    - Optional repeat completion rewards

- Screens the web page should have with a priority rating are:
    - Introduction (3)
        - After registering, the "Guild Receptionist" should walk the user through all the available features, including the Quest Board, Registration Card, Quest Details, accepting and completing quests, etc..  This is essentially a tutorial, teaching the user how to use and navigate the application.
    - Adventurer's Guild Registration (2)
        - When the user first arrives, the application should walk them through a process of "Registering with the Adventurer's Guild".
        - The user should sign up with their name, as well as providing a "Party" name.
        - These values should be saved and referred to going forward. 
    - Quest Board (1)
        - Should show available quests, presented in a "Quest Board" style, similar to what you see in media while still being functional.
        - Should allow the user to view the details of the quest. 
        - Should allow the user to accept a quest, removing it from the board and adding it to their Active Quests.
    - Accepted Quests (1)
        - Should allow the user to view the details of a Quest
        - Should give the user an option to "Turn In" the quest, attempting to complete it.  This should prompt the user to get confirmation from the "Guild Master" (A separate person in real life) on completion of the quest. 
    - Registration Card displaying information (1)
        - Should show the user's registered adventurer name, their registered party, and the number of Guild Points they've owned.
    - Quest Details view (1)
        - Applicable to quests on the board, accepted quests, or completed quests.