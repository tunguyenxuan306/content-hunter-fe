export type LegalLocale = "vi" | "en";
export type LegalPageKey = "privacy" | "terms" | "data-deletion";

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
  steps?: string[];
  link?: { label: string; href: string };
  placeholder?: string;
  callout?: string;
};

export type LegalDocument = {
  title: string;
  description: string;
  updatedLabel: string;
  updatedDate: string;
  sections: LegalSection[];
};

const updatedDate = "2026-12-12";

export const legalDocuments: Record<LegalLocale, Record<LegalPageKey, LegalDocument>> = {
  vi: {
    privacy: {
      title: "Chính sách quyền riêng tư",
      description: "Thông tin về dữ liệu Content Hunter xử lý, mục đích sử dụng, lưu trữ và quyền của người dùng.",
      updatedLabel: "Ngày cập nhật",
      updatedDate,
      sections: [
        { title: "1. Giới thiệu", paragraphs: ["Content Hunter là nền tảng hỗ trợ người dùng quản lý nguồn nội dung, biên tập nội dung và lập lịch đăng bài lên Facebook Page do người dùng quản lý.", "Chúng tôi tôn trọng quyền riêng tư và cam kết bảo vệ dữ liệu cá nhân của người dùng."] },
        { title: "2. Dữ liệu chúng tôi thu thập", paragraphs: ["Tùy theo chức năng người dùng sử dụng, Content Hunter có thể xử lý:", "Chúng tôi không yêu cầu người dùng cung cấp mật khẩu Facebook."], items: ["Thông tin tài khoản: email, tên hiển thị và thông tin xác thực.", "Thông tin Facebook: Facebook User ID, Page ID, tên Page và thông tin quyền truy cập được Meta cho phép.", "Dữ liệu nội dung: nội dung bài viết, thông tin nguồn, thời gian đăng và dữ liệu tương tác được API cho phép truy cập.", "Dữ liệu vận hành: lịch sử quét, lịch sử đăng bài, trạng thái công việc và nhật ký lỗi.", "Dữ liệu do người dùng cung cấp: nội dung biên tập, hình ảnh, thông tin thương hiệu và lịch đăng."] },
        { title: "3. Mục đích sử dụng dữ liệu", items: ["Xác thực tài khoản và quản lý phiên đăng nhập.", "Kết nối và quản lý Facebook Page mà người dùng có quyền quản lý.", "Truy cập nội dung nguồn thông qua các API chính thức của Meta trong phạm vi quyền được cấp.", "Lưu nội dung nguồn để người dùng tham khảo và biên tập.", "Hỗ trợ viết lại nội dung theo thương hiệu của người dùng.", "Quản lý phê duyệt, lịch đăng và lịch sử xuất bản.", "Bảo vệ hệ thống, phát hiện lỗi và ngăn chặn hành vi trái phép."] },
        { title: "4. Sử dụng dữ liệu Facebook", paragraphs: ["Content Hunter sử dụng API chính thức của Meta và chỉ truy cập dữ liệu trong phạm vi quyền mà Meta và người dùng đã cấp.", "Việc một Facebook Page có thể xem công khai không đồng nghĩa Content Hunter được phép truy cập mọi nội dung của Page đó.", "Content Hunter không sử dụng scraping, cookie trình duyệt hoặc biện pháp vượt qua giới hạn truy cập của Meta.", "Nội dung nguồn được lưu để tham khảo và biên tập, không được tự động đăng lại nguyên văn."] },
        { title: "5. Biên tập và xuất bản nội dung", paragraphs: ["Nội dung do AI hỗ trợ tạo ra chỉ là bản nháp. Người dùng phải xem xét và phê duyệt trước khi lên lịch.", "Hệ thống chỉ xuất bản lên Facebook Page do người dùng quản lý và đã xác minh quyền truy cập. Không tự ý đăng bài lên Page nguồn hoặc Page của bên thứ ba.", "Người dùng phải bảo đảm có quyền sử dụng hình ảnh, video và tài liệu đưa vào bài đăng."] },
        { title: "6. Lưu trữ và bảo mật", paragraphs: ["Chúng tôi áp dụng các biện pháp kỹ thuật phù hợp để bảo vệ dữ liệu, bao gồm kiểm soát quyền truy cập, mã hóa thông tin xác thực cần bảo vệ và quản lý phiên đăng nhập.", "Dữ liệu được lưu trong thời gian cần thiết để cung cấp dịch vụ, đáp ứng nghĩa vụ pháp lý và xử lý các yêu cầu hợp lệ. Thời hạn lưu cụ thể có thể phụ thuộc vào loại dữ liệu, mục đích xử lý và yêu cầu của Meta."] },
        { title: "7. Chia sẻ dữ liệu", paragraphs: ["Chúng tôi không bán dữ liệu cá nhân của người dùng. Dữ liệu chỉ được chia sẻ khi cần thiết để cung cấp chức năng người dùng yêu cầu, kết nối Meta/Facebook qua API chính thức, vận hành hạ tầng kỹ thuật hoặc tuân thủ yêu cầu pháp luật hợp lệ.", "Các nhà cung cấp dịch vụ chỉ được xử lý dữ liệu trong phạm vi cần thiết cho nhiệm vụ được giao."] },
        { title: "8. Quyền của người dùng", items: ["Xem và cập nhật thông tin tài khoản.", "Ngắt kết nối Facebook.", "Yêu cầu truy cập, chỉnh sửa hoặc xóa dữ liệu cá nhân.", "Yêu cầu xóa dữ liệu Facebook đã được Content Hunter lưu trữ.", "Ngừng sử dụng dịch vụ."] },
        { title: "9. Xóa dữ liệu", paragraphs: ["Người dùng có thể xem hướng dẫn gửi yêu cầu xóa dữ liệu tại liên kết bên dưới. Yêu cầu hợp lệ sẽ được xác minh và xử lý theo chính sách lưu trữ dữ liệu, nghĩa vụ pháp lý và yêu cầu của Meta."], callout: "Lưu ý: trang này hiện chỉ cung cấp hướng dẫn, không tự gửi yêu cầu đến backend và không tự xóa dữ liệu. Chưa thể gửi yêu cầu qua kênh email cho đến khi đơn vị vận hành bổ sung email hỗ trợ chính thức và xác nhận quy trình tiếp nhận.", link: { label: "https://content-hunter-fe.vercel.app/vi/data-deletion", href: "/vi/data-deletion" } },
        { title: "10. Thay đổi chính sách", paragraphs: ["Chúng tôi có thể cập nhật chính sách này khi chức năng hoặc yêu cầu pháp lý thay đổi. Phiên bản mới sẽ được công bố trên trang này."] },
        { title: "11. Liên hệ", paragraphs: ["Đơn vị vận hành: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "CẦN BỔ SUNG EMAIL HỖ TRỢ CHÍNH THỨC — chưa được đơn vị vận hành cung cấp." },
      ],
    },
    terms: {
      title: "Điều khoản dịch vụ",
      description: "Điều khoản sử dụng Content Hunter, kết nối Facebook, nội dung, phê duyệt và xuất bản.",
      updatedLabel: "Ngày cập nhật",
      updatedDate,
      sections: [
        { title: "1. Chấp thuận điều khoản", paragraphs: ["Khi đăng ký hoặc sử dụng Content Hunter, người dùng xác nhận đã đọc và đồng ý với Điều khoản dịch vụ này và Chính sách quyền riêng tư. Nếu không đồng ý, người dùng không nên tiếp tục sử dụng dịch vụ."] },
        { title: "2. Mô tả dịch vụ", paragraphs: ["Content Hunter cung cấp công cụ hỗ trợ quản lý nguồn nội dung, kết nối Facebook qua OAuth, thu thập dữ liệu nguồn mà Meta cho phép truy cập, lưu nội dung tham khảo, biên tập theo thương hiệu, quản lý phê duyệt và lịch đăng, và xuất bản lên Facebook Page do người dùng quản lý.", "Các chức năng phụ thuộc vào quyền truy cập, tình trạng API và chính sách của Meta."] },
        { title: "3. Tài khoản người dùng", paragraphs: ["Người dùng có trách nhiệm cung cấp thông tin đăng ký chính xác, bảo vệ thông tin đăng nhập, không chia sẻ tài khoản trái phép, thông báo khi phát hiện truy cập bất thường và chịu trách nhiệm về hoạt động qua tài khoản của mình.", "Chúng tôi có thể tạm khóa tài khoản khi phát hiện hành vi vi phạm hoặc rủi ro bảo mật."] },
        { title: "4. Kết nối Facebook", paragraphs: ["Người dùng chỉ được kết nối Facebook Page mà họ có quyền quản lý hợp lệ. Việc truy cập phụ thuộc vào quyền Meta cấp cho ứng dụng, quyền người dùng cấp qua OAuth, vai trò quản lý Page và tình trạng Meta Graph API.", "Content Hunter không cam kết truy cập được mọi Facebook Page hoặc mọi nội dung công khai."] },
        { title: "5. Quy định về nội dung", paragraphs: ["Người dùng chịu trách nhiệm về nội dung đưa vào hệ thống và nội dung được xuất bản. Nội dung nguồn chỉ được dùng làm tài liệu tham khảo và phải được biên tập phù hợp trước khi xuất bản."], items: ["Không sao chép và đăng lại nội dung trái phép.", "Không sử dụng hình ảnh, video hoặc tài liệu không có quyền sử dụng.", "Không xâm phạm bản quyền hoặc quyền riêng tư của người khác.", "Không đăng nội dung lừa đảo, gây hại hoặc vi phạm pháp luật.", "Không sử dụng hệ thống để spam hoặc thao túng tương tác."] },
        { title: "6. Phê duyệt và xuất bản", paragraphs: ["Content Hunter yêu cầu người dùng kiểm tra và phê duyệt nội dung trước khi lên lịch. Người dùng chịu trách nhiệm kiểm tra nội dung bài đăng, quyền sử dụng hình ảnh, Page đích, thời gian đăng, và tính hợp pháp cũng như chính xác của thông tin.", "Hệ thống chỉ được phép đăng lên Page do người dùng quản lý và đã xác minh."] },
        { title: "7. AI và nội dung được hỗ trợ tạo", paragraphs: ["Nội dung do AI tạo hoặc chỉnh sửa chỉ mang tính hỗ trợ. Người dùng phải tự kiểm tra tính chính xác, quyền sở hữu trí tuệ và sự phù hợp trước khi sử dụng. Content Hunter không bảo đảm nội dung AI luôn chính xác hoặc phù hợp với mọi mục đích."] },
        { title: "8. Dịch vụ bên thứ ba", paragraphs: ["Content Hunter có thể phụ thuộc vào Meta/Facebook và các nhà cung cấp hạ tầng kỹ thuật. Thay đổi API, quyền truy cập, giới hạn sử dụng hoặc sự cố từ nhà cung cấp có thể làm gián đoạn chức năng. Content Hunter không kiểm soát quyết định xét duyệt hoặc cấp quyền của Meta."] },
        { title: "9. Giới hạn trách nhiệm", paragraphs: ["Trong phạm vi pháp luật cho phép, Content Hunter không chịu trách nhiệm đối với việc Meta từ chối cấp quyền hoặc thay đổi API, sự cố ngoài khả năng kiểm soát, nội dung người dùng cung cấp hoặc phê duyệt, việc sử dụng tài liệu không có quyền hợp pháp, hoặc thiệt hại từ thông tin không chính xác do người dùng cung cấp. Điều khoản này không loại trừ trách nhiệm mà pháp luật không cho phép loại trừ."] },
        { title: "10. Tạm ngừng và chấm dứt", paragraphs: ["Chúng tôi có thể giới hạn hoặc tạm ngừng tài khoản để bảo vệ hệ thống, người dùng hoặc tuân thủ pháp luật. Người dùng có thể ngừng sử dụng dịch vụ và gửi yêu cầu xóa dữ liệu."] },
        { title: "11. Thay đổi điều khoản", paragraphs: ["Điều khoản có thể được cập nhật theo sự thay đổi của dịch vụ và quy định pháp luật. Phiên bản mới sẽ được công bố trên trang này."] },
        { title: "12. Liên hệ", paragraphs: ["Đơn vị vận hành: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "CẦN BỔ SUNG EMAIL HỖ TRỢ CHÍNH THỨC — chưa được đơn vị vận hành cung cấp." },
      ],
    },
    "data-deletion": {
      title: "Hướng dẫn xóa dữ liệu người dùng",
      description: "Thông tin về cách yêu cầu truy cập hoặc xóa dữ liệu Content Hunter và dữ liệu Facebook liên quan.",
      updatedLabel: "Ngày cập nhật",
      updatedDate,
      sections: [
        { title: "1. Quyền yêu cầu xóa dữ liệu", paragraphs: ["Người dùng Content Hunter có quyền yêu cầu xóa dữ liệu cá nhân và dữ liệu Facebook được liên kết với tài khoản của mình, theo quy định pháp luật và chính sách áp dụng."] },
        { title: "2. Cách gửi yêu cầu xóa dữ liệu", paragraphs: ["Các bước dưới đây là hướng dẫn dự kiến qua email; kênh tiếp nhận chưa thể sử dụng cho đến khi đơn vị vận hành bổ sung địa chỉ chính thức và xác nhận quy trình."], steps: ["Gửi email đến địa chỉ hỗ trợ chính thức.", "Dùng email đã đăng ký tài khoản Content Hunter.", "Đặt tiêu đề: YÊU CẦU XÓA DỮ LIỆU CONTENT HUNTER.", "Ghi rõ yêu cầu xóa tài khoản và/hoặc dữ liệu Facebook liên quan.", "Cung cấp thông tin cần thiết để xác minh chủ tài khoản."], placeholder: "CẦN BỔ SUNG EMAIL HỖ TRỢ CHÍNH THỨC — chưa được đơn vị vận hành cung cấp.", callout: "Không gửi mật khẩu Facebook, access token hoặc thông tin xác thực bí mật qua email." },
        { title: "3. Dữ liệu có thể được yêu cầu xóa", items: ["Thông tin tài khoản Content Hunter.", "Thông tin Facebook User ID được lưu trữ.", "Thông tin Facebook Page đã kết nối.", "Token và thông tin xác thực Facebook.", "Nội dung nguồn đã lưu.", "Nội dung nháp và nội dung biên tập.", "Lịch đăng và lịch sử hoạt động liên quan."] },
        { title: "4. Quy trình xử lý", steps: ["Xác minh danh tính và quyền yêu cầu.", "Ghi nhận phạm vi dữ liệu cần xóa.", "Ngừng các hoạt động xử lý không còn cần thiết.", "Thực hiện xóa dữ liệu thuộc phạm vi yêu cầu.", "Xử lý các bản sao lưu theo chính sách lưu trữ áp dụng.", "Thông báo kết quả cho người yêu cầu."], placeholder: "CẦN BỔ SUNG THỜI HẠN XỬ LÝ ĐÃ ĐƯỢC ĐƠN VỊ VẬN HÀNH PHÊ DUYỆT.", paragraphs: ["Một số dữ liệu có thể phải được lưu giữ trong thời gian cần thiết để tuân thủ nghĩa vụ pháp lý, giải quyết tranh chấp hoặc bảo vệ an toàn hệ thống."], callout: "Trang này hiện chỉ cung cấp hướng dẫn. Trang chưa gửi yêu cầu đến backend và Content Hunter chưa có cơ chế tự phục vụ để xác minh hoặc xóa dữ liệu qua giao diện này." },
        { title: "5. Ngắt kết nối Facebook", paragraphs: ["Người dùng có thể ngắt kết nối Facebook khỏi Content Hunter. Việc ngắt kết nối không nhất thiết đồng nghĩa toàn bộ dữ liệu đã được xóa. Nếu muốn xóa dữ liệu đã lưu, người dùng cần gửi yêu cầu theo hướng dẫn khi kênh liên hệ chính thức đã được bổ sung."] },
        { title: "6. Thu hồi quyền ứng dụng trên Facebook", paragraphs: ["Người dùng cũng có thể truy cập phần Cài đặt Facebook, mục Ứng dụng và trang web, để xem hoặc gỡ ứng dụng Content Hunter. Việc gỡ ứng dụng trên Facebook và yêu cầu xóa dữ liệu tại Content Hunter là hai thao tác riêng biệt."] },
        { title: "7. Trạng thái yêu cầu", paragraphs: ["Sau khi gửi yêu cầu qua kênh chính thức đã được công bố, người dùng có thể liên hệ email hỗ trợ để hỏi về tiến độ xử lý. Chúng tôi không yêu cầu người dùng cung cấp mật khẩu Facebook hoặc access token để thực hiện việc xóa dữ liệu."] },
        { title: "8. Liên hệ", paragraphs: ["Đơn vị vận hành: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "CẦN BỔ SUNG EMAIL HỖ TRỢ CHÍNH THỨC — chưa được đơn vị vận hành cung cấp." },
      ],
    },
  },
  en: {
    privacy: {
      title: "Privacy Policy",
      description: "How Content Hunter processes, uses, stores, and protects user data, and the choices available to users.",
      updatedLabel: "Last updated",
      updatedDate,
      sections: [
        { title: "1. Introduction", paragraphs: ["Content Hunter helps users manage content sources, edit content, and schedule posts to Facebook Pages they manage.", "We respect privacy and are committed to protecting users’ personal data."] },
        { title: "2. Data we collect", paragraphs: ["Depending on the features used, Content Hunter may process:", "We do not ask users to provide their Facebook password."], items: ["Account information: email, display name, and authentication information.", "Facebook information: Facebook User ID, Page ID, Page name, and access information permitted by Meta.", "Content data: post content, source information, posting time, and interaction data accessible through the API.", "Operational data: scan history, publishing history, job status, and error logs.", "User-provided data: edited content, images, brand information, and schedules."] },
        { title: "3. How we use data", items: ["Authenticate accounts and manage sessions.", "Connect and manage Facebook Pages that users are authorized to manage.", "Access source content through official Meta APIs within granted permissions.", "Store source content for users to reference and edit.", "Support rewriting content to match a user’s brand.", "Manage approvals, schedules, and publishing history.", "Protect the system, identify errors, and prevent unauthorized activity."] },
        { title: "4. Facebook data use", paragraphs: ["Content Hunter uses official Meta APIs and accesses data only within permissions granted by Meta and the user.", "A publicly viewable Facebook Page does not mean Content Hunter is authorized to access all of its content.", "Content Hunter does not use scraping, browser cookies, or methods that bypass Meta access limits.", "Source content is stored for reference and editing; it is not automatically reposted verbatim."] },
        { title: "5. Editing and publishing", paragraphs: ["AI-assisted content is a draft. Users must review and approve it before scheduling.", "The system publishes only to a Facebook Page managed by the user with verified access. It does not publish to a source Page or a third party’s Page without authorization.", "Users must ensure they have the rights to use images, video, and other materials in a post."] },
        { title: "6. Storage and security", paragraphs: ["We use appropriate technical safeguards, including access controls, protection of credentials that require protection, and session management.", "Data is retained as needed to provide the service, meet legal obligations, and handle valid requests. Retention periods may depend on the data type, processing purpose, and Meta requirements."] },
        { title: "7. Data sharing", paragraphs: ["We do not sell users’ personal data. Data is shared only as needed to provide a requested feature, connect to Meta/Facebook through official APIs, operate technical infrastructure, or comply with valid legal requests.", "Service providers may process data only as needed for their assigned tasks."] },
        { title: "8. User choices", items: ["View and update account information.", "Disconnect Facebook.", "Request access to, correction of, or deletion of personal data.", "Request deletion of Facebook data stored by Content Hunter.", "Stop using the service."] },
        { title: "9. Data deletion", paragraphs: ["Users can review the instructions for submitting a deletion request at the link below. Valid requests will be verified and handled under the data retention policy, legal obligations, and Meta requirements."], callout: "This page currently provides instructions only; it does not submit a request to the backend or delete data. Email requests cannot be submitted through this channel until the operator provides an official support email and confirms the intake process.", link: { label: "https://content-hunter-fe.vercel.app/en/data-deletion", href: "/en/data-deletion" } },
        { title: "10. Policy changes", paragraphs: ["We may update this policy when features or legal requirements change. The latest version will be published on this page."] },
        { title: "11. Contact", paragraphs: ["Operator: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "OFFICIAL SUPPORT EMAIL REQUIRED — not yet provided by the operator." },
      ],
    },
    terms: {
      title: "Terms of Service",
      description: "Terms for using Content Hunter, connecting Facebook, handling content, approvals, and publishing.",
      updatedLabel: "Last updated",
      updatedDate,
      sections: [
        { title: "1. Acceptance", paragraphs: ["By registering for or using Content Hunter, users confirm that they have read and agree to these Terms of Service and the Privacy Policy. Users who do not agree should not continue using the service."] },
        { title: "2. Service description", paragraphs: ["Content Hunter provides tools to manage content sources, connect to Facebook through OAuth, collect source data Meta permits, store reference content, support brand-aligned editing, manage approvals and schedules, and publish to Facebook Pages managed by users.", "Features depend on access permissions, API availability, and Meta policies."] },
        { title: "3. User accounts", paragraphs: ["Users must provide accurate registration information, protect their credentials, avoid unauthorized account sharing, report suspicious access, and are responsible for activity through their account.", "We may temporarily suspend an account if we identify a violation or security risk."] },
        { title: "4. Connecting Facebook", paragraphs: ["Users may connect only Facebook Pages they are legitimately authorized to manage. Access depends on permissions Meta grants to the app, permissions users grant through OAuth, Page roles, and Meta Graph API availability.", "Content Hunter does not guarantee access to every Facebook Page or all public content."] },
        { title: "5. Content rules", paragraphs: ["Users are responsible for content they submit and content they publish. Source content is reference material and must be appropriately edited before publication."], items: ["Do not copy and republish content unlawfully.", "Do not use images, video, or materials without usage rights.", "Do not infringe another person’s copyright or privacy.", "Do not publish deceptive, harmful, or unlawful content.", "Do not use the system to spam or manipulate engagement."] },
        { title: "6. Approval and publishing", paragraphs: ["Content Hunter requires users to review and approve content before scheduling. Users are responsible for checking post content, image rights, destination Page, posting time, and the lawfulness and accuracy of information.", "The system may publish only to a Page managed by the user with verified access."] },
        { title: "7. AI-assisted content", paragraphs: ["AI-generated or edited content is provided as assistance only. Users must check accuracy, intellectual property rights, and suitability before use. Content Hunter does not guarantee that AI content is accurate or suitable for every purpose."] },
        { title: "8. Third-party services", paragraphs: ["Content Hunter may depend on Meta/Facebook and infrastructure providers. API, access, usage-limit changes, or provider outages may interrupt features. Content Hunter does not control Meta’s review or permission decisions."] },
        { title: "9. Limitation of liability", paragraphs: ["To the extent permitted by law, Content Hunter is not responsible for Meta denying permissions or changing APIs, events outside its control, content users submit or approve, use of materials without lawful rights, or losses caused by inaccurate information supplied by users. These terms do not exclude liability that cannot legally be excluded."] },
        { title: "10. Suspension and termination", paragraphs: ["We may limit or suspend an account to protect the system or users, or to comply with law. Users may stop using the service and submit a data deletion request."] },
        { title: "11. Changes to these terms", paragraphs: ["These terms may change as the service or legal requirements change. The latest version will be published on this page."] },
        { title: "12. Contact", paragraphs: ["Operator: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "OFFICIAL SUPPORT EMAIL REQUIRED — not yet provided by the operator." },
      ],
    },
    "data-deletion": {
      title: "User Data Deletion Instructions",
      description: "How to request access to or deletion of Content Hunter data and related Facebook data.",
      updatedLabel: "Last updated",
      updatedDate,
      sections: [
        { title: "1. Right to request deletion", paragraphs: ["Content Hunter users may request deletion of personal data and Facebook data linked to their account, subject to applicable law and policies."] },
        { title: "2. How to submit a deletion request", paragraphs: ["The steps below describe a proposed email process. This channel cannot be used until the operator provides an official address and confirms the handling process."], steps: ["Email the official support address.", "Use the email address registered to the Content Hunter account.", "Use the subject: CONTENT HUNTER DATA DELETION REQUEST.", "Specify whether you are requesting account deletion and/or deletion of related Facebook data.", "Provide information needed to verify account ownership."], placeholder: "OFFICIAL SUPPORT EMAIL REQUIRED — not yet provided by the operator.", callout: "Do not send your Facebook password, access token, or other secret credentials by email." },
        { title: "3. Data that may be included", items: ["Content Hunter account information.", "Stored Facebook User ID.", "Connected Facebook Page information.", "Facebook tokens and credentials.", "Stored source content.", "Draft and edited content.", "Related schedules and activity history."] },
        { title: "4. Handling process", steps: ["Verify identity and authority to make the request.", "Record the requested scope.", "Stop processing that is no longer necessary.", "Delete data covered by the request.", "Handle backups under the applicable retention policy.", "Notify the requester of the outcome."], placeholder: "PROCESSING TIMEFRAME REQUIRES OPERATOR APPROVAL.", paragraphs: ["Some data may need to be retained as necessary to meet legal obligations, resolve disputes, or protect system security."], callout: "This page currently provides instructions only. It does not submit a request to the backend, and Content Hunter does not provide a self-service interface here to verify or delete data." },
        { title: "5. Disconnecting Facebook", paragraphs: ["Users can disconnect Facebook from Content Hunter. Disconnecting does not necessarily delete all data. To request deletion of stored data, use the instructions after an official contact channel has been published."] },
        { title: "6. Revoking app access on Facebook", paragraphs: ["Users can also open Facebook Settings, go to Apps and Websites, and review or remove Content Hunter. Removing the app from Facebook and requesting deletion of data from Content Hunter are separate actions."] },
        { title: "7. Request status", paragraphs: ["After submitting a request through the published official channel, users may contact support to ask about its status. We do not ask users to provide their Facebook password or access token to process a deletion request."] },
        { title: "8. Contact", paragraphs: ["Operator: Content Hunter", "Website: https://content-hunter-fe.vercel.app"], placeholder: "OFFICIAL SUPPORT EMAIL REQUIRED — not yet provided by the operator." },
      ],
    },
  },
};

export const legalPageLinks: Record<LegalPageKey, { vi: string; en: string }> = {
  privacy: { vi: "Chính sách quyền riêng tư", en: "Privacy Policy" },
  terms: { vi: "Điều khoản dịch vụ", en: "Terms of Service" },
  "data-deletion": { vi: "Hướng dẫn xóa dữ liệu", en: "Data Deletion" },
};
