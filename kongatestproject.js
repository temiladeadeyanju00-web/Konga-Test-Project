/*
=====================================================================
 KONGA CHECKOUT AUTOMATION - QA SCRIPT
=====================================================================
 Purpose: Simulates a full customer purchase journey on konga.com,
 from login through to attempting a card payment with a deliberately
 invalid card number, then captures and logs the resulting error.

 Flow covered:
   1) Sign in
   2) Browse: Computers & Accessories > Laptops > Apple MacBooks
   3) Add product to cart, go to checkout
   4) Enter delivery phone number, select card payment
   5) Fill card form (number/expiry/cvv/PIN) with a bad card number
   6) Confirm the validation error text is shown correctly

 Setup:
   Create a `.env` file in this same folder with:
     KONGA_USERNAME=<your test account phone number>
     KONGA_PASSWORD=<your test account password>
     TEST_CARD_NUMBER=<any number that fails a Luhn check>
     TEST_CARD_EXPIRY=<future date, MM/YY format>
     TEST_CARD_CVV=<any 3 digits>
=====================================================================
*/

const { Builder, By, until } = require('selenium-webdriver')
require('chromedriver')
require('dotenv').config({ path: require('path').resolve(__dirname, '.env') })

async function runCheckoutTest() {
    const browser = await new Builder().forBrowser('chrome').build()

    try {
        await browser.manage().window().maximize()
        await browser.get('https://www.konga.com/')

        // Not every session shows the cookie banner, so failure here shouldn't
        // stop the whole test - just move on if it's absent.
        try {
            const cookieAcceptBtn = await browser.wait(
                until.elementLocated(By.xpath("//button[contains(text(),'Accept All')]")),
                3000
            )
            await cookieAcceptBtn.click()
        } catch {
            console.log('No cookie prompt this run - moving on')
        }

        /* ---------------------- SIGN IN ---------------------- */
        const loginTrigger = await browser.findElement(By.css('[data-test-id="nav-login-button"]'))
        await loginTrigger.click()

        // Heads up: the login panel slides in from the right. Selenium can
        // report an element "visible" mid-animation, so we pad with a short
        // manual delay after the visibility check to avoid interaction errors.
        const emailField = await browser.wait(
            until.elementLocated(By.css('[data-test-id="login-username-input"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(emailField), 5000)
        await browser.sleep(500)
        await emailField.sendKeys(process.env.KONGA_USERNAME)

        const passwordField = await browser.wait(
            until.elementLocated(By.css('[data-test-id="login-password-input"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(passwordField), 5000)
        await passwordField.sendKeys(process.env.KONGA_PASSWORD)

        const signInBtn = await browser.findElement(By.css('[data-test-id="login-submit-button"]'))
        await signInBtn.click()

        // A darkened overlay sits behind the login panel and takes a moment
        // to clear after submitting. If we click too early it eats the click
        // instead of whatever's underneath, so we wait for it to disappear.
        try {
            const dimOverlay = await browser.findElement(By.css('.fixed.inset-0.z-998'))
            await browser.wait(until.stalenessOf(dimOverlay), 5000)
        } catch {
            console.log('No dimmed overlay found - continuing')
        }

        /* ------------------ BROWSE TO PRODUCT ------------------ */
        const categoryLink = await browser.wait(
            until.elementLocated(By.css('a[href*="/category/computers-accessories"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(categoryLink), 5000)
        await categoryLink.click()

        // If this step ever misbehaves on a slower connection, uncomment
        // below to confirm the click actually changed the page:
        // await browser.sleep(1000)
        // console.log('Landed on:', await browser.getCurrentUrl())

        // Giving this one a longer timeout (10s) since page transition speed
        // can vary a fair bit depending on network/machine.
        const laptopsCategoryLink = await browser.wait(
            until.elementLocated(By.css('a[href*="/category/laptops"]')),
            10000
        )
        await browser.wait(until.elementIsVisible(laptopsCategoryLink), 5000)
        await laptopsCategoryLink.click()

        const macbookFilter = await browser.wait(
            until.elementLocated(By.css('[data-test-category-value="Computers and Accessories > Laptops > Apple MacBooks"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(macbookFilter), 5000)
        await macbookFilter.click()

        /* ------------------ CART & CHECKOUT ------------------ */
        const addToCartBtn = await browser.wait(
            until.elementLocated(By.css('[data-test-id="product-card-add-to-cart"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(addToCartBtn), 5000)
        await addToCartBtn.click()

        // Skips opening the cart drawer entirely - the confirmation toast
        // that pops up after adding an item has its own checkout shortcut.
        const checkoutFromToast = await browser.wait(
            until.elementLocated(By.css('[data-test-id="notification-action-proceed-to-checkout"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(checkoutFromToast), 5000)
        await checkoutFromToast.click()

        // Sanity check: uncomment if this step ever times out again, to see
        // which page we actually landed on.
        // await browser.sleep(1000)
        // console.log('Landed on:', await browser.getCurrentUrl())

        const phoneField = await browser.wait(
            until.elementLocated(By.css('[data-test-id="alternatePhoneNumber-input"]')),
            10000
        )
        await browser.wait(until.elementIsVisible(phoneField), 5000)
        await phoneField.sendKeys(process.env.KONGA_USERNAME)

        const cardPaymentOption = await browser.wait(
            until.elementLocated(By.css('[data-test-id="checkout-payment-kpaygateway"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(cardPaymentOption), 5000)
        await cardPaymentOption.click()

        const placeOrderBtn = await browser.wait(
            until.elementLocated(By.css('[data-test-id="checkout-place-order-button"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(placeOrderBtn), 5000)
        await placeOrderBtn.click()

        /* --------------- CARD PAYMENT (3rd-party iframe) --------------- */
        // The card entry UI belongs to KongaPay, a separate payment provider
        // loaded inside its own iframe on a different domain. Selenium can't
        // "see" anything inside it until we explicitly switch context in.
        const paymentFrame = await browser.wait(
            until.elementLocated(By.css('#kpg-frame-component')),
            10000
        )
        await browser.switchTo().frame(paymentFrame)

        const cardOptionBtn = await browser.wait(
            until.elementLocated(By.css('.dashboard-card__button.Card')),
            10000
        )
        await browser.wait(until.elementIsVisible(cardOptionBtn), 5000)
        await cardOptionBtn.click()

        const cardNumberField = await browser.wait(
            until.elementLocated(By.id('card-number')),
            5000
        )
        await browser.wait(until.elementIsVisible(cardNumberField), 5000)
        await cardNumberField.sendKeys(process.env.TEST_CARD_NUMBER)

        const expiryField = await browser.wait(
            until.elementLocated(By.id('expiry')),
            5000
        )
        await browser.wait(until.elementIsVisible(expiryField), 5000)
        await expiryField.sendKeys(process.env.TEST_CARD_EXPIRY)

        const cvvField = await browser.wait(
            until.elementLocated(By.id('cvv')),
            5000
        )
        await browser.wait(until.elementIsVisible(cvvField), 5000)
        await cvvField.sendKeys(process.env.TEST_CARD_CVV)

        // The PIN pad won't accept typed input at all (keyboard entry is
        // blocked on purpose), so digits have to be clicked on screen.
        // Button positions reshuffle after every tap as an anti-keylogging
        // measure, which means we re-fetch the button list on every loop
        // pass rather than reusing element references from earlier.
        //
        // A plain .click() also doesn't reliably register here - Selenium's
        // visibility checks get thrown off by the shuffle animation - so we
        // fire the click straight through executeScript instead, which
        // sidesteps that check completely.
        for (let digit = 0; digit < 4; digit++) {
            const keypadButtons = await browser.wait(
                until.elementsLocated(By.css('.pin-keypad__button')),
                5000
            )
            const pick = Math.floor(Math.random() * keypadButtons.length)
            await browser.executeScript("arguments[0].click();", keypadButtons[pick])
            await browser.sleep(400)
        }

        const submitPaymentBtn = await browser.wait(
            until.elementLocated(By.id('validateCardForm')),
            5000
        )
        await browser.executeScript("arguments[0].click();", submitPaymentBtn)

        /* --------------- CONFIRM VALIDATION ERROR --------------- */
        // TEST_CARD_NUMBER needs to be a number that fails Luhn validation
        // client-side. A real (but declined) card number would instead get
        // sent to the payment processor and return a totally different type
        // of error, so it's important this stays an invalid-format number.
        const validationError = await browser.wait(
            until.elementLocated(By.id('error-message')),
            5000
        )
        await browser.wait(until.elementIsVisible(validationError), 5000)

        const errorMessageText = await validationError.getText()
        console.log('Validation error shown:', errorMessageText)

        await browser.sleep(3000) // hold on screen briefly so it's visible

        const dismissModalBtn = await browser.wait(
            until.elementLocated(By.css('.data-card__close')),
            5000
        )
        await browser.executeScript("arguments[0].click();", dismissModalBtn)

        await browser.switchTo().defaultContent()
        await browser.sleep(2000)

    } catch (err) {
        console.log('Test run failed:', err)

    } finally {
        // Guarantees the browser closes even if a step above throws,
        // so Chrome never gets left running in the background.
        await browser.quit()
    }
}

runCheckoutTest()