/*
=====================================================================
 KONGA CHECKOUT AUTOMATION - QA SCRIPT
=====================================================================
 Simulates login through checkout on konga.com, ending with an
 invalid card payment attempt to confirm the error message shows.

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

        // Dismiss the cookie banner if it shows up.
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

        // Wait for the login panel to finish sliding in, then enter email.
        const emailField = await browser.wait(
            until.elementLocated(By.css('[data-test-id="login-username-input"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(emailField), 5000)
        await browser.sleep(500)
        await emailField.sendKeys(process.env.KONGA_USERNAME)

        // Enter password.
        const passwordField = await browser.wait(
            until.elementLocated(By.css('[data-test-id="login-password-input"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(passwordField), 5000)
        await passwordField.sendKeys(process.env.KONGA_PASSWORD)

        // Submit login.
        const signInBtn = await browser.findElement(By.css('[data-test-id="login-submit-button"]'))
        await signInBtn.click()

        // Wait for the login backdrop to clear before clicking anything else.
        try {
            const dimOverlay = await browser.findElement(By.css('.fixed.inset-0.z-998'))
            await browser.wait(until.stalenessOf(dimOverlay), 5000)
        } catch {
            console.log('No dimmed overlay found - continuing')
        }

        /* ------------------ BROWSE TO PRODUCT ------------------ */
        // Go to Computers & Accessories.
        const categoryLink = await browser.wait(
            until.elementLocated(By.css('a[href*="/category/computers-accessories"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(categoryLink), 5000)
        await categoryLink.click()

        // Debug helper - uncomment to confirm the page actually navigated.
        // await browser.sleep(1000)
        // console.log('Landed on:', await browser.getCurrentUrl())

        // Click into Laptops.
        const laptopsCategoryLink = await browser.wait(
            until.elementLocated(By.css('a[href*="/category/laptops"]')),
            10000
        )
        await browser.wait(until.elementIsVisible(laptopsCategoryLink), 5000)
        await laptopsCategoryLink.click()

        // Filter to Apple MacBooks.
        const macbookFilter = await browser.wait(
            until.elementLocated(By.css('[data-test-category-value="Computers and Accessories > Laptops > Apple MacBooks"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(macbookFilter), 5000)
        await macbookFilter.click()

        /* ------------------ CART & CHECKOUT ------------------ */
        // Add the product to cart.
        const addToCartBtn = await browser.wait(
            until.elementLocated(By.css('[data-test-id="product-card-add-to-cart"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(addToCartBtn), 5000)
        await addToCartBtn.click()

        // Go straight to checkout from the "added to cart" toast.
        const checkoutFromToast = await browser.wait(
            until.elementLocated(By.css('[data-test-id="notification-action-proceed-to-checkout"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(checkoutFromToast), 5000)
        await checkoutFromToast.click()

        // Debug helper - uncomment if this step ever times out.
        // await browser.sleep(1000)
        // console.log('Landed on:', await browser.getCurrentUrl())

        // Enter delivery phone number. Saves a screenshot if this field
        // never shows up, so we can see what actually blocked it.
        let phoneField
        try {
            phoneField = await browser.wait(
                until.elementLocated(By.css('[data-test-id="alternatePhoneNumber-input"]')),
                10000
            )
            await browser.wait(until.elementIsVisible(phoneField), 5000)
        } catch (e) {
            console.log('Phone field not found. Current URL:', await browser.getCurrentUrl())
            const screenshotData = await browser.takeScreenshot()
            require('fs').writeFileSync('checkout-debug.png', screenshotData, 'base64')
            console.log('Saved screenshot to checkout-debug.png for inspection')
            throw e
        }
        await phoneField.sendKeys(process.env.KONGA_USERNAME)

        // Select card payment.
        const cardPaymentOption = await browser.wait(
            until.elementLocated(By.css('[data-test-id="checkout-payment-kpaygateway"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(cardPaymentOption), 5000)
        await cardPaymentOption.click()

        // Place the order.
        const placeOrderBtn = await browser.wait(
            until.elementLocated(By.css('[data-test-id="checkout-place-order-button"]')),
            5000
        )
        await browser.wait(until.elementIsVisible(placeOrderBtn), 5000)
        await placeOrderBtn.click()

        /* --------------- CARD PAYMENT (3rd-party iframe) --------------- */
        // Switch into KongaPay's iframe before interacting with anything inside it.
        const paymentFrame = await browser.wait(
            until.elementLocated(By.css('#kpg-frame-component')),
            10000
        )
        await browser.switchTo().frame(paymentFrame)

        // Select the "Card" payment option.
        const cardOptionBtn = await browser.wait(
            until.elementLocated(By.css('.dashboard-card__button.Card')),
            10000
        )
        await browser.wait(until.elementIsVisible(cardOptionBtn), 5000)
        await cardOptionBtn.click()

        // Enter card number.
        const cardNumberField = await browser.wait(
            until.elementLocated(By.id('card-number')),
            5000
        )
        await browser.wait(until.elementIsVisible(cardNumberField), 5000)
        await cardNumberField.sendKeys(process.env.TEST_CARD_NUMBER)

        // Enter expiry date.
        const expiryField = await browser.wait(
            until.elementLocated(By.id('expiry')),
            5000
        )
        await browser.wait(until.elementIsVisible(expiryField), 5000)
        await expiryField.sendKeys(process.env.TEST_CARD_EXPIRY)

        // Enter CVV.
        const cvvField = await browser.wait(
            until.elementLocated(By.id('cvv')),
            5000
        )
        await browser.wait(until.elementIsVisible(cvvField), 5000)
        await cvvField.sendKeys(process.env.TEST_CARD_CVV)

        // Enter a random 4-digit PIN via the on-screen keypad (typing is
        // blocked). Buttons are re-fetched each loop since positions shuffle,
        // and clicks fire via JS since the shuffle animation confuses Selenium.
        for (let digit = 0; digit < 4; digit++) {
            const keypadButtons = await browser.wait(
                until.elementsLocated(By.css('.pin-keypad__button')),
                5000
            )
            const pick = Math.floor(Math.random() * keypadButtons.length)
            await browser.executeScript("arguments[0].click();", keypadButtons[pick])
            await browser.sleep(400)
        }

        // Submit the card form.
        const submitPaymentBtn = await browser.wait(
            until.elementLocated(By.id('validateCardForm')),
            5000
        )
        await browser.executeScript("arguments[0].click();", submitPaymentBtn)

        /* --------------- CONFIRM VALIDATION ERROR --------------- */
        // Wait for the "Invalid card number" alert. Its id varies between
        // sessions, so we match on role="alert" + tooltip class instead.
        // Saves a screenshot if it doesn't show up in time.
        let validationError
        try {
            validationError = await browser.wait(
                until.elementLocated(By.css('.form__tooltip[role="alert"]')),
                15000
            )
            await browser.wait(until.elementIsVisible(validationError), 5000)
        } catch (e) {
            console.log('Error message not found. Current URL:', await browser.getCurrentUrl())
            const screenshotData = await browser.takeScreenshot()
            require('fs').writeFileSync('payment-debug.png', screenshotData, 'base64')
            console.log('Saved screenshot to payment-debug.png for inspection')
            throw e
        }

        // Print the captured error message clearly.
        const errorMessageText = await validationError.getText()
        console.log('')
        console.log('=====================================')
        console.log('  VALIDATION ERROR CAPTURED')
        console.log('  Message:', errorMessageText)
        console.log('=====================================')
        console.log('')

        // Pause so the error is visible on screen before closing.
        await browser.sleep(6000)

        // Close the card modal.
        const dismissModalBtn = await browser.wait(
            until.elementLocated(By.css('.data-card__close')),
            5000
        )
        await browser.executeScript("arguments[0].click();", dismissModalBtn)

        // Exit the iframe and pause briefly before quitting.
        await browser.switchTo().defaultContent()
        await browser.sleep(2000)

    } catch (err) {
        console.log('Test run failed:', err)

    } finally {
        // Always quit, even on failure, so Chrome doesn't stay open.
        await browser.quit()
    }
}

runCheckoutTest()