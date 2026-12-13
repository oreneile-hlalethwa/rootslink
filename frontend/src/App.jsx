import { Routes, Route } from "react-router-dom";
import Splash from "./pages/Splash.jsx";
import Welcome from "./pages/Welcome.jsx";
import Login from "./pages/Login.jsx";
import SignupVisitor from "./pages/SignupVisitor.jsx";
import SignupHost from "./pages/SignupHost.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import VisitorHome from "./pages/visitor/Home.jsx";
import Explore from "./pages/visitor/Explore.jsx";
import ScanPay from "./pages/visitor/ScanPay.jsx";
import VisitorWallet from "./pages/visitor/Wallet.jsx";
import VisitorProfile from "./pages/visitor/Profile.jsx";

import HostHome from "./pages/host/Home.jsx";
import HostListings from "./pages/host/Listings.jsx";
import ListingForm from "./pages/host/ListingForm.jsx";
import HostWallet from "./pages/host/Wallet.jsx";
import HostInsights from "./pages/host/Insights.jsx";
import HostProfile from "./pages/host/Profile.jsx";
import HostMoney from "./pages/host/Money.jsx";
import NewPost from "./pages/host/NewPost.jsx";
import PostPage from "./pages/PostPage.jsx";
import Messages from "./pages/Messages.jsx";
import Chat from "./pages/Chat.jsx";
import ExperiencePage from "./pages/ExperiencePage.jsx";
import BookPage from "./pages/visitor/BookPage.jsx";
import Trips from "./pages/visitor/Trips.jsx";
import HostBookings from "./pages/host/Bookings.jsx";
import StoryBuilder from "./pages/host/StoryBuilder.jsx";
import StoryPage from "./pages/StoryPage.jsx";
import VRPage from "./pages/VRPage.jsx";
import LessonPage from "./pages/LessonPage.jsx";
import LessonsManager from "./pages/host/LessonsManager.jsx";
import EditProfile from "./pages/EditProfile.jsx";
import Saved from "./pages/visitor/Saved.jsx";
import Payout from "./pages/host/Payout.jsx";
import Rootsie from "./pages/Rootsie.jsx";
import HostReviews from "./pages/host/Reviews.jsx";
import CommunityHistory from "./pages/host/CommunityHistory.jsx";

// Shorthand: only logged-in users with this role can open the page
const visitor = (page) => <ProtectedRoute role="visitor">{page}</ProtectedRoute>;
const host = (page) => <ProtectedRoute role="host">{page}</ProtectedRoute>;

export default function App() {
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup/visitor" element={<SignupVisitor />} />
        <Route path="/signup/host" element={<SignupHost />} />

        <Route path="/visitor/home" element={visitor(<VisitorHome />)} />
        <Route path="/visitor/explore" element={visitor(<Explore />)} />
        <Route path="/visitor/scan" element={visitor(<ScanPay />)} />
        <Route path="/visitor/wallet" element={visitor(<VisitorWallet />)} />
        <Route path="/visitor/trips" element={visitor(<Trips />)} />
        <Route path="/visitor/saved" element={visitor(<Saved />)} />
        <Route path="/experience/:id/book" element={visitor(<BookPage />)} />
        <Route path="/visitor/profile" element={visitor(<VisitorProfile />)} />

        <Route path="/host/home" element={host(<HostHome />)} />
        <Route path="/host/listings" element={host(<HostListings />)} />
        <Route path="/host/listings/new" element={host(<ListingForm />)} />
        <Route path="/host/listings/:id/edit" element={host(<ListingForm />)} />
        <Route path="/host/wallet" element={host(<HostWallet />)} />
        <Route path="/host/insights" element={host(<HostInsights />)} />
        <Route path="/host/profile" element={host(<HostProfile />)} />
        <Route path="/host/money" element={host(<HostMoney />)} />
        <Route path="/host/bookings" element={host(<HostBookings />)} />
        <Route path="/host/listings/:id/story" element={host(<StoryBuilder />)} />
        <Route path="/host/listings/:id/lessons" element={host(<LessonsManager />)} />
        <Route path="/host/payout" element={host(<Payout />)} />
        <Route path="/host/reviews" element={host(<HostReviews />)} />
        <Route path="/host/community" element={host(<CommunityHistory />)} />
        <Route path="/host/posts/new" element={host(<NewPost />)} />

        <Route path="/post/:id" element={<ProtectedRoute>{<PostPage />}</ProtectedRoute>} />
        <Route path="/messages" element={<ProtectedRoute>{<Messages />}</ProtectedRoute>} />
        <Route path="/messages/:userId" element={<ProtectedRoute>{<Chat />}</ProtectedRoute>} />
        <Route path="/experience/:id" element={<ProtectedRoute>{<ExperiencePage />}</ProtectedRoute>} />
        <Route path="/experience/:id/story" element={<ProtectedRoute>{<StoryPage />}</ProtectedRoute>} />
        <Route path="/experience/:id/vr" element={<ProtectedRoute>{<VRPage />}</ProtectedRoute>} />
        <Route path="/lesson/:id" element={<ProtectedRoute>{<LessonPage />}</ProtectedRoute>} />
        <Route path="/profile/edit" element={<ProtectedRoute>{<EditProfile />}</ProtectedRoute>} />
        <Route path="/help" element={<ProtectedRoute>{<Rootsie />}</ProtectedRoute>} />
      </Routes>
    </div>
  );
}