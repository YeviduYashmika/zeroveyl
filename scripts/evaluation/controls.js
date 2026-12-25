// Assumed legitimate contexts, including deliberate edge cases. All hosts
// are fictional. Pair the same eight account paths over both transports.
const accounts = [
    "members.riverbank.test/login", "desk.cedar.test/sign-in?lang=en",
    "staff.harbour.test/password", "portal.library.test/reset-password",
    "mail.campus.test/verify", "benefits.union.test/unlock",
    "club.garden.test/signin.aspx", "courses.learn.test/login.php?next=/classes"
];

export const controls = [
    ["HTTPS accounts", accounts.map(entry => "https://" + entry)],
    ["HTTP accounts", accounts.map(entry => "http://" + entry)],
    ["SSO and redirects", [
        "https://id.bridge.test/oauth/authorize?client_id=calendar",
        "https://auth.coast.test/sso?return=https%3A%2F%2Fdesk.coast.test%2Fhome",
        "https://portal.guild.test/login?next=https%3A%2F%2Fshop.guild.test%2Fbasket",
        "https://campus.pines.test/saml/consume", "https://id.meadow.test/oidc/callback",
        "https://tickets.stage.test/signin?returnUrl=%2Fseason%2Fpass",
        "https://start.hill.test/continue?next=https%3A%2F%2Flearn.partner.test",
        "https://join.valley.test/auth/start?scope=openid%20profile"
    ]],
    ["Localized pages", [
        "https://store.grove.test/si/ගිණුම", "https://health.lake.test/ta/கணக்கு",
        "https://bibliothèque.test/fr/connexion", "https://rail.trips.test/de/anmelden",
        "https://arts.studio.test/es/mi-cuenta", "https://gallery.city.test/ja/ログイン",
        "https://library.council.test/pt/senha", "https://events.hall.test/it/accesso"
    ]],
    ["Help and shopping", [
        "https://docs.petal.test/guides/login", "https://help.slate.test/reset-password/faq",
        "https://market.fair.test/checkout?step=payment", "https://gear.outdoors.test/product/camera-123456",
        "https://faq.ferry.test/secure-account", "https://shop.clay.test/orders/verify#delivery",
        "https://support.reed.test/search?q=verify+email", "https://books.paper.test/account/orders"
    ]],
    ["Development servers", [
        "http://localhost:4173/login", "http://127.0.0.1:8081/dashboard",
        "http://[::1]:5173/sign-in", "https://qa.team.build.test:8443/status",
        "http://192.0.2.47:8080/", "https://preview-234567.lab.test/docs",
        "http://dev.staging.work.test:3000/help", "https://api.v2.qa.eu.team.build.test/status"
    ]],
    ["Numbered services", [
        "https://rack123456.test/login", "https://b2b4u8.test/sign-in",
        "https://team-portal-login-east.test/password", "https://node-200031.fleet.test/login",
        "https://district802.test/login", "https://s3c7x9.test/status",
        "https://a123456.test/", "https://build-450123.test/account/settings"
    ]],
    ["Partner integrations", [
        "https://paypal.payments.coop.test/verify", "https://google.connect.school.test/login",
        "https://microsoft.services.college.test/signin", "https://apple.devices.museum.test/verify",
        "https://amazon.orders.bazaar.test/help", "https://connect.agency.test/integrations/google",
        "https://docs.community.test/paypal/setup", "https://support.workshop.test/microsoft/account"
    ]]
];
