// Deploy only to the separate Google project. Never store an administrator key on a client.
export const communityRules=String.raw`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function verified() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com'
        && !('tenant' in request.auth.token.firebase);
    }
    function me() {
      return hashing.sha256(('LessonLeaf/beta/' + request.auth.uid).toUtf8()).toHexString().lower();
    }
    function mine(k) { return verified() && me() == k; }
    function scoped(a) { return verified() && me() in a.members; }
    function profile(k) { return get(/databases/$(database)/documents/leafPeople/$(k)).data; }
    function room(r) { return get(/databases/$(database)/documents/leafRooms/$(r)).data; }
    function stateAfter(k) { return getAfter(/databases/$(database)/documents/soloState/$(k)).data; }
    function epoch(t) { return t is int && t >= 0 && t <= request.time.toMillis() + 60000; }
    match /soloState/{k} {
      allow get: if mine(k);
      allow create,update: if mine(k) && request.resource.data.shared is bool
        && (request.resource.data.shared == true || !existsAfter(/databases/$(database)/documents/leafScores/$(k)));
      match /betaLibrary/{id} {
        allow read,delete: if mine(k);
        allow create,update: if mine(k) && id.matches('[0-9a-f-]{36}')
          && request.resource.data.keys().hasOnly(['s','unit','lesson','title','y','t','d','done','note','mark','at','rev','updated'])
          && request.resource.data.note is string && request.resource.data.note.size() <= 12000
          && request.resource.data.rev is int && request.resource.data.rev > 0;
      }
    }
    match /leafScores/{k} {
      function valid(d) {
        return d.keys().hasOnly(['alias','day','today','week','month','year'])
          && d.alias.matches('Leaf [A-F0-9]{8}') && d.alias == stateAfter(k).alias
          && d.day is int && d.day >= 0 && d.day * 86400000 <= request.time.toMillis() + 19860000
          && d.today is int && d.today >= 0 && d.today <= 86400
          && d.week is int && d.week >= d.today && d.week <= 604800
          && d.month is int && d.month >= d.today && d.month <= 2678400
          && d.year is int && d.year >= d.month && d.year <= 31622400;
      }
      allow read: if verified();
      allow create,update: if mine(k) && stateAfter(k).shared == true && valid(request.resource.data);
      allow delete: if mine(k);
    }
    match /leafPeople/{k} {
      allow get: if mine(k);
      allow create: if mine(k) && request.resource.data.keys().hasOnly(['code'])
        && request.resource.data.code.matches('[A-F0-9]{16}')
        && getAfter(/databases/$(database)/documents/leafCodes/$(request.resource.data.code)).data.key == k;
      allow update: if mine(k) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['sent','recent']);
    }
    match /leafCodes/{code} {
      allow get: if verified() && code.matches('[A-F0-9]{16}');
      allow create: if mine(request.resource.data.key) && code.matches('[A-F0-9]{16}')
        && request.resource.data.keys().hasOnly(['key'])
        && getAfter(/databases/$(database)/documents/leafPeople/$(me())).data.code == code;
    }
    match /leafPairs/{id} {
      function validPair(rid) {
        let r = getAfter(/databases/$(database)/documents/leafRooms/$(rid)).data;
        return r.members[0] == me() && id == r.members[0] + '.' + r.members[1];
      }
      allow get: if verified() && (id.matches(me() + '[.][a-f0-9]{64}') || id.matches('[a-f0-9]{64}[.]' + me()));
      allow create: if verified() && request.resource.data.keys().hasOnly(['rid'])
        && request.resource.data.rid.matches('[0-9a-f-]{36}') && validPair(request.resource.data.rid);
    }
    match /leafRooms/{rid} {
      function newInvite(d) {
        let a=d.members[0];
        let b=d.members[1];
        let forward=a + '.' + b;
        let reverse=b + '.' + a;
        return d.keys().hasOnly(['members','aliases','targetCode','status','updated','n']) && a==me()
          && b.matches('[a-f0-9]{64}') && a!=b && d.members is list && d.members.size()==2
          && d.status=='pending' && d.n==0 && epoch(d.updated)
          && d.targetCode.matches('[A-F0-9]{16}')
          && get(/databases/$(database)/documents/leafCodes/$(d.targetCode)).data.key==b
          && d.aliases is list && d.aliases.size()==2
          && d.aliases[0]==profile(a).code[0:6] && d.aliases[1]==d.targetCode[0:6]
          && !existsAfter(/databases/$(database)/documents/leafPairs/$(reverse))
          && !exists(/databases/$(database)/documents/leafPairs/$(forward))
          && getAfter(/databases/$(database)/documents/leafPairs/$(forward)).data.rid==rid;
      }
      function validChange(old,d) {
        let diff=d.diff(old).affectedKeys();
        return epoch(d.updated) && (
          (diff.hasOnly(['updated','status']) && (
            (old.status=='pending' && old.members[1]==me() && d.status in ['accepted','declined'])
            || (old.status in ['pending','accepted'] && d.status=='blocked')))
          || (old.status=='accepted' && diff.hasOnly(['updated','n','last'])
            && d.n==old.n+1 && d.last.matches(me()+'[.][0-9a-f-]{36}')
            && getAfter(/databases/$(database)/documents/leafRooms/$(rid)/messages/$(d.last)).data.n==d.n));
      }
      allow read: if scoped(resource.data);
      allow create: if verified() && rid.matches('[0-9a-f-]{36}') && newInvite(request.resource.data);
      allow update: if scoped(resource.data) && validChange(resource.data,request.resource.data);
      match /messages/{id} {
        function connected() { return scoped(room(rid)) && room(rid).status=='accepted'; }
        function validMsg(d) {
          let changed=getAfter(/databases/$(database)/documents/leafRooms/$(rid)).data;
          return d.keys().hasOnly(['body','created','sender','n']) && d.sender==me()
            && id.matches(me()+'[.][0-9a-f-]{36}') && d.n==room(rid).n+1
            && changed.last==id && changed.n==d.n && changed.status=='accepted'
            && d.body is string && d.body.size()>0 && d.body.size()<=1200 && epoch(d.created);
        }
        allow read: if connected();
        allow create: if connected() && validMsg(request.resource.data);
      }
    }
  }
}`
