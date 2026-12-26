#:property TargetFramework=net10.0-windows
#:property UseWindowsForms=true
#:property UseWPF=true
#:property PublishAot=false
#:package Microsoft.Web.WebView2@1.0.4314.35

using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.IO;
using System.Windows.Forms;

// 从仓库根目录运行。用真实的 WebView2 加载双宠离线文件，不碰玩家存档或系统鼠标。
static class DesktopTest
{
    [STAThread]
    static int Main()
    {
        var page = Path.GetFullPath("dist/小小同桌.html");
        if (!File.Exists(page)) throw new FileNotFoundException("请先运行 world/standalone.py", page);
        var profile = Directory.CreateTempSubdirectory("ouse-pets-test-");
        using var form = new Form { ShowInTaskbar = false, Opacity = 0, ClientSize = new(1080, 720) };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        form.Controls.Add(view);
        var exitCode = 1;
        form.Shown += async (_, _) =>
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile.FullName);
                await view.EnsureCoreWebView2Async(env);
                Console.WriteLine($"WebView2 {env.BrowserVersionString}");
                var result = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
                view.CoreWebView2.WebMessageReceived += (_, e) => result.TrySetResult(e.TryGetWebMessageAsString());
                await view.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(
                    File.ReadAllText("world/windows_smoke.js"));
                view.Source = new Uri(page);
                var message = await result.Task.WaitAsync(TimeSpan.FromSeconds(45));
                Console.WriteLine(message);
                if (message.StartsWith("PASS ")) exitCode = 0;
            }
            catch (Exception e) { Console.Error.WriteLine(e); }
            finally { form.Close(); }
        };
        Application.Run(form);
        // 浏览器进程在控件销毁后异步释放临时文件。
        for (int i = 0; i < 40 && Directory.Exists(profile.FullName); i++)
        {
            try { Directory.Delete(profile.FullName, recursive: true); }
            catch (IOException) { Thread.Sleep(100); }
            catch (UnauthorizedAccessException) { Thread.Sleep(100); }
        }
        if (Directory.Exists(profile.FullName)) Console.Error.WriteLine($"临时目录仍被占用 {profile.FullName}");
        return exitCode;
    }
}
