# API

#### authorize()

  * Gets `signKey` from `req.__signKey`.
  * Generates hash from given parameters and signKey.
  * Compares generated hash with one from `headers.authorization`.
  * Accepts more than one sign key while keys are rotated, see [Verify sign keys](#verify-sign-keys).
  * Might call `next()` with the `ServiceAuthError` error. Possible error messages:
    * `The 'signKey' is not found.`
    * `Invalid authorization key.`
 
  ``` javascript
     const AuthService = require('service-auth')
  
     router.post('/',
       // ... middleware to get signKey and set on req.__signKey
       AuthService.authorize,
      
       // ... more middlewares
       // handler
     )
  ```

#### Verify sign keys

  Optional environment variables which let `authorize()` accept several sign keys at once,
  so a key can be rotated without failed requests.

  | Variable                                  | Sign key it extends      |
  |-------------------------------------------|--------------------------|
  | `MICRO_SERVICES_VERIFY_SIGN_KEYS`         | Micro-services sign key  |
  | `WORKERS_MICRO_SERVICES_VERIFY_SIGN_KEYS` | Workers sign key         |

  * The value is a `;` separated list of keys, e.g. `old-key;new-key`. Keys must not contain `;`.
  * A list is used only when it contains `req.__signKey`. The request is then valid if it is signed with any key of that list.
  * When no list contains `req.__signKey`, only `req.__signKey` is accepted.
  * The lists are independent: a key of one list is never accepted for a route which uses a key of the other list.
  * Empty entries and surrounding whitespace are ignored.
  * Requests are still signed with a single key. Only verification uses the lists.

  Key rotation:

  1. Set the list to `old-key;new-key` on every service which verifies requests.
  2. Change the sign key to `new-key` on every service, in any order.
  3. Set the list to `new-key`, or remove it.

#### setAuthorization(...)

  * Sets authorization.
  * Sets `nonce`, `clientid`, `timestamp`, `authorization` headers.
  * New options object is returned.
 
  ``` javascript
     const AuthService = require('service-auth')
   
     const initialOptions = {
        uri: 
        // ... lot more
        
        headers: {  // optional, defaults to {}  
          ...  
        }
     }
     const finalOptions = AuthService.setAuthorization(initialOptions, signKey, clientId),
  ```
