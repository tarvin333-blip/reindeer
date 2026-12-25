# Firebase rules for the player stalls (PATCH 281)

Firebase Console > project `reindeer-7a802` > Realtime Database > **Rules**.
Add this block next to the ones that are already there (`accounts`, `duels`, `pvp_profiles`, `saves`), with a comma between the blocks, then press **Publish**.
Nothing else has to change. The STALLS tab in the Item Shop appears by itself once the rules are live.

```json
"market": {
  ".read": true,
  ".indexOn": ["at"],
  "$k": {
    ".write": "auth != null && ((!data.exists() && newData.child('u').val() === auth.uid && !newData.child('b').exists()) || (!newData.exists() && data.child('u').val() === auth.uid && data.child('b').exists()))",
    ".validate": "newData.hasChildren(['u', 'h', 'i', 'q', 'p', 'at'])",
    "b": { ".write": "auth != null && data.parent().exists() && !data.exists() && newData.val() === auth.uid", ".validate": "newData.isString()" },
    "u": { ".validate": "newData.isString() && newData.val().length < 130" },
    "h": { ".validate": "newData.isString() && newData.val().length <= 40" },
    "s": { ".validate": "newData.isString() && newData.val().length <= 18" },
    "n": { ".validate": "newData.isString() && newData.val().length <= 20" },
    "i": { ".validate": "newData.isString() && newData.val().length <= 40" },
    "q": { ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 20" },
    "l": { ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 10" },
    "p": { ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 30000" },
    "at": { ".validate": "newData.isNumber() && newData.val() <= now" },
    "$other": { ".validate": false }
  }
}
```

What the rules do: anybody may look, only signed-in players may sell or buy, one buyer per listing, and only the seller can remove a listing that was bought or taken back.
What they cannot do: check that a hero really owned the goods or the coins. The save lives on the player's device, so price limits and the 5% fee keep the damage small.
