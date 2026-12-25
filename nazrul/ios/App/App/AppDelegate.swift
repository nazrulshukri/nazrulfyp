import UIKit
import Capacitor
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// Holds the BookingFlex web view below the clock and battery icons, so page
/// text, sticky tabs and full-screen pop-ups never slide underneath them. The
/// strip behind those icons takes the page's own theme colour, light or dark.
class AppContainerViewController: UIViewController {
    private let web = CAPBridgeViewController()
    private var observers: [NSKeyValueObservation] = []
    private var barStyle: UIStatusBarStyle = .lightContent

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.039, green: 0.086, blue: 0.133, alpha: 1)
        addChild(web)
        web.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web.view)
        NSLayoutConstraint.activate([
            web.view.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.view.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            web.view.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor)
        ])
        web.didMove(toParent: self)
        if let page = web.webView {
            observers = [
                page.observe(\.themeColor) { [weak self] page, _ in self?.matchPage(page) },
                page.observe(\.isLoading) { [weak self] page, _ in self?.matchPage(page) }
            ]
        }
    }

    private func matchPage(_ page: WKWebView) {
        // Until the page has loaded, its colour is only the website's default.
        guard !page.isLoading, let color = page.themeColor else { return }
        view.backgroundColor = color
        page.backgroundColor = color
        page.scrollView.backgroundColor = color
        var white: CGFloat = 0
        color.getWhite(&white, alpha: nil)
        barStyle = white > 0.5 ? .darkContent : .lightContent
        setNeedsStatusBarAppearanceUpdate()
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { barStyle }
}
