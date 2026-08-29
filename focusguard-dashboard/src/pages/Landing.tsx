/**
 * FocusGuard AI Landing Page
 * Production-quality marketing page for FocusGuard AI productivity monitoring system
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { publicApi } from '../api/publicApi';
import {
  Shield,
  Menu,
  X,
  CheckCircle,
  AlertTriangle,
  Clock,
  Activity,
  BarChart3,
  Building2,
  Lock,
  Database,
  Server,
  Info,
  Code,
  ChevronRight,
  Eye,
  Brain,
  Bell,
  Coffee,
  PauseCircle,
  PlayCircle,
  TrendingUp,
  Users,
  Globe,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';

const LandingPage: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orgRequestModalOpen, setOrgRequestModalOpen] = useState(false);
  const [orgRequestSubmitted, setOrgRequestSubmitted] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const navigate = useNavigate();

  // Organization request form state - matches backend schema OrganizationRequestCreate
  const [orgRequestForm, setOrgRequestForm] = useState({
    organization_name: '',
    industry: '',
    address: '',
    timezone: '',
    requester_full_name: '',
    requester_email: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleOrgRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await publicApi.submitOrganizationRequest(orgRequestForm);
      setOrgRequestSubmitted(true);
      setTimeout(() => {
        setOrgRequestModalOpen(false);
        setOrgRequestSubmitted(false);
        setOrgRequestForm({
          organization_name: '',
          industry: '',
          address: '',
          timezone: '',
          requester_full_name: '',
          requester_email: '',
        });
      }, 3000);
    } catch (error) {
      // Extract error message from axios error response
      let errorMessage = 'Failed to submit organization request. Please try again.';
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as any;
        errorMessage = axiosError.response?.data?.detail || 
                      axiosError.response?.data?.message ||
                      errorMessage;
      }
      // Log only the backend error message, not the full Axios error
      console.log('Organization request validation error:', errorMessage);
      setSubmitError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const faqs = [
    {
      question: 'What is FocusGuard AI?',
      answer: 'FocusGuard AI is a browser-based productivity monitoring and analytics system that helps organizations understand productivity patterns, detect distractions and inactivity, and provides timely interventions to help employees stay focused and balanced.',
    },
    {
      question: 'What does the browser extension monitor?',
      answer: 'The Chrome extension monitors active browser activity, including website visits, session duration, and idle periods. It categorizes websites as productive, non-productive, or neutral based on configurable classification rules.',
    },
    {
      question: 'How are websites classified?',
      answer: 'Websites are classified using a category-based system. Categories like Development, Productivity, and Education are marked as productive, while categories like Social Media and Entertainment are marked as non-productive. Organizations can customize these classifications.',
    },
    {
      question: 'What is the Focus Score?',
      answer: 'The Focus Score is a simple metric representing the ratio of productive time to total active time. It provides a quick overview of how focused a user has been during their work sessions.',
    },
    {
      question: 'How do alerts work?',
      answer: 'Alerts are threshold-based interventions triggered by specific conditions: excessive distraction alerts when non-productive activity exceeds thresholds, break reminders after extended productive work, inactivity alerts after prolonged idle periods, and welcome-back messages when resuming activity after confirmed long inactivity.',
    },
    {
      question: 'What happens when a user becomes inactive?',
      answer: 'When a user is inactive for a configured threshold (e.g., 10 minutes), the system detects this as a long inactivity period. The user receives an inactivity alert, and when they resume activity, a welcome-back intervention is provided.',
    },
    {
      question: 'Who can access organization data?',
      answer: 'Organization data is accessible to authorized users within that organization. Admins can view organizational analytics and employee profiles. Employees can view their own productivity data. Role-based access control ensures proper data access.',
    },
    {
      question: 'How does organization access work?',
      answer: 'Organizations can request access through the landing page. Once approved by a super admin, the requester receives administrator credentials and can invite employees. Each organization has isolated tenant data.',
    },
    {
      question: 'How is tenant data separated?',
      answer: 'Multi-tenant architecture ensures complete data isolation between organizations. Each organization has its own database schema isolation, and role-based access control prevents cross-organization data access.',
    },
    {
      question: 'How do I request organization access?',
      answer: 'Click the "Request Organization Access" button on this page, fill out the organization request form with your details, and submit. A super admin will review your request. If approved, you will receive administrator access credentials.',
    },
    {
      question: 'How do I log in?',
      answer: 'Click the "Login" button to navigate to the authentication page. If your organization has already been set up and you have been invited, use your provided credentials to log in.',
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <Shield className="w-8 h-8 text-green-600" />
              <span className="text-xl font-bold text-gray-900">FocusGuard AI</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              <a href="#hero" className="text-gray-600 hover:text-gray-900 transition-colors">
                Home
              </a>
              <a href="#how-it-works" className="text-gray-600 hover:text-gray-900 transition-colors">
                How It Works
              </a>
              <a href="#features" className="text-gray-600 hover:text-gray-900 transition-colors">
                Features
              </a>
              <a href="#technology" className="text-gray-600 hover:text-gray-900 transition-colors">
                Technology
              </a>
              <a href="#privacy" className="text-gray-600 hover:text-gray-900 transition-colors">
                Privacy
              </a>
              <a href="#faq" className="text-gray-600 hover:text-gray-900 transition-colors">
                FAQ
              </a>
            </div>

            {/* Desktop CTA */}
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={() => navigate('/login')}
                className="text-gray-600 hover:text-gray-900 transition-colors font-medium"
              >
                Login
              </button>
              <button
                onClick={() => setOrgRequestModalOpen(true)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                Request Organization Access
              </button>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-200 px-4 py-4 space-y-4">
            <a href="#hero" className="block text-gray-600 hover:text-gray-900">
              Home
            </a>
            <a href="#how-it-works" className="block text-gray-600 hover:text-gray-900">
              How It Works
            </a>
            <a href="#features" className="block text-gray-600 hover:text-gray-900">
              Features
            </a>
            <a href="#technology" className="block text-gray-600 hover:text-gray-900">
              Technology
            </a>
            <a href="#privacy" className="block text-gray-600 hover:text-gray-900">
              Privacy
            </a>
            <a href="#faq" className="block text-gray-600 hover:text-gray-900">
              FAQ
            </a>
            <div className="pt-4 border-t border-gray-200 space-y-2">
              <button
                onClick={() => navigate('/login')}
                className="w-full text-left text-gray-600 hover:text-gray-900 font-medium"
              >
                Login
              </button>
              <button
                onClick={() => setOrgRequestModalOpen(true)}
                className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium"
              >
                Request Organization Access
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section id="hero" className="pt-32 pb-20 bg-dark-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div className="text-dark-text">
              <h1 className="text-5xl lg:text-6xl font-bold mb-6 leading-tight">
                Stay focused.
                <br />
                We've got your back.
              </h1>
              <p className="text-xl text-dark-muted mb-8 leading-relaxed">
                FocusGuard AI monitors browser activity, helps organizations understand productivity patterns,
                detects distractions and inactivity, and provides timely interventions to help employees stay
                focused and balanced.
              </p>

              {/* Value Props */}
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-6 h-6 text-green-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-lg">Smart Monitoring</h3>
                    <p className="text-dark-muted">Understand browser activity in real time.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Bell className="w-6 h-6 text-green-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-lg">Timely Interventions</h3>
                    <p className="text-dark-muted">Get alerts when attention starts drifting.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <BarChart3 className="w-6 h-6 text-green-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-lg">Actionable Insights</h3>
                    <p className="text-dark-muted">Use productivity analytics to understand and improve work patterns.</p>
                  </div>
                </div>
              </div>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => navigate('/login')}
                  className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-center"
                >
                  Login to Dashboard
                </button>
                <button
                  onClick={() => setOrgRequestModalOpen(true)}
                  className="px-8 py-3 border border-dark-border text-dark-text rounded-lg hover:bg-dark-surface transition-colors font-medium text-center"
                >
                  Request Organization Access
                </button>
              </div>
            </div>

            {/* Right - Dashboard Visualization */}
            <div className="relative">
              <div className="bg-dark-surface backdrop-blur rounded-2xl border border-dark-border p-6 shadow-2xl">
                {/* Dashboard Mockup Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <Shield className="w-6 h-6 text-green-500" />
                    <span className="text-dark-text font-semibold">Today's Productivity</span>
                  </div>
                  <span className="text-dark-muted text-sm">Demo Visualization</span>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-dark-bg rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span className="text-dark-muted text-sm">Productive</span>
                    </div>
                    <p className="text-2xl font-bold text-dark-text">4h 32m</p>
                  </div>
                  <div className="bg-dark-bg rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                      <span className="text-dark-muted text-sm">Distractive</span>
                    </div>
                    <p className="text-2xl font-bold text-dark-text">1h 15m</p>
                  </div>
                  <div className="bg-dark-bg rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="w-4 h-4 text-purple-500" />
                      <span className="text-dark-muted text-sm">Idle</span>
                    </div>
                    <p className="text-2xl font-bold text-dark-text">45m</p>
                  </div>
                  <div className="bg-dark-bg rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Activity className="w-4 h-4 text-blue-500" />
                      <span className="text-dark-muted text-sm">Focus Score</span>
                    </div>
                    <p className="text-2xl font-bold text-dark-text">78%</p>
                  </div>
                </div>

                {/* Alert Popup Mockup */}
                <div className="bg-white rounded-lg p-4 shadow-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Coffee className="w-5 h-5 text-amber-500" />
                    <span className="font-semibold text-gray-900 text-sm">FocusGuard — Time for a break</span>
                  </div>
                  <p className="text-gray-600 text-sm">
                    You've been working productively for a while. Take a short break to stay fresh.
                  </p>
                </div>

                <p className="text-center text-dark-muted text-xs mt-4">
                  * Values shown are illustrative demo data
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why FocusGuard AI Section */}
      <section className="py-20 bg-dark-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Why is FocusGuard AI needed?</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Small distractions accumulate into lost productive time. Understanding attention patterns
              is key to building better work habits.
            </p>
          </div>

          {/* Problem Flow */}
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex-1 text-center">
                <div className="bg-dark-bg border border-dark-border rounded-xl p-6">
                  <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-3" />
                  <h3 className="font-semibold text-dark-text mb-2">Small Distraction</h3>
                  <p className="text-sm text-dark-muted">A quick check of social media</p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-dark-border hidden md:block" />
              <div className="flex-1 text-center">
                <div className="bg-dark-bg border border-dark-border rounded-xl p-6">
                  <RefreshCw className="w-8 h-8 text-orange-500 mx-auto mb-3" />
                  <h3 className="font-semibold text-dark-text mb-2">Repeated Interruptions</h3>
                  <p className="text-sm text-dark-muted">Multiple distractions throughout the day</p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-dark-border hidden md:block" />
              <div className="flex-1 text-center">
                <div className="bg-dark-bg border border-dark-border rounded-xl p-6">
                  <Clock className="w-8 h-8 text-yellow-500 mx-auto mb-3" />
                  <h3 className="font-semibold text-dark-text mb-2">Lost Productive Time</h3>
                  <p className="text-sm text-dark-muted">Hours of potential work lost</p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-dark-border hidden md:block" />
              <div className="flex-1 text-center">
                <div className="bg-dark-bg border border-dark-border rounded-xl p-6">
                  <Brain className="w-8 h-8 text-purple-500 mx-auto mb-3" />
                  <h3 className="font-semibold text-dark-text mb-2">Broken Focus</h3>
                  <p className="text-sm text-dark-muted">Difficulty maintaining deep work</p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-dark-border hidden md:block" />
              <div className="flex-1 text-center">
                <div className="bg-dark-bg border border-dark-border rounded-xl p-6">
                  <TrendingUp className="w-8 h-8 text-dark-muted mx-auto mb-3" />
                  <h3 className="font-semibold text-dark-text mb-2">Difficult Recovery</h3>
                  <p className="text-sm text-dark-muted">Hard to get back on track</p>
                </div>
              </div>
            </div>

            <div className="mt-12 bg-dark-bg border border-dark-border rounded-xl p-8">
              <h3 className="text-xl font-semibold text-dark-text mb-4 text-center">
                Productivity is more than just time spent working
              </h3>
              <div className="grid md:grid-cols-3 gap-6">
                <div className="text-center">
                  <Eye className="w-6 h-6 text-green-500 mx-auto mb-2" />
                  <p className="text-dark-muted">How often attention shifts</p>
                </div>
                <div className="text-center">
                  <Clock className="w-6 h-6 text-green-500 mx-auto mb-2" />
                  <p className="text-dark-muted">How long distractions last</p>
                </div>
                <div className="text-center">
                  <Activity className="w-6 h-6 text-green-500 mx-auto mb-2" />
                  <p className="text-dark-muted">Whether productive sessions are sustained</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 bg-dark-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">How FocusGuard AI Works</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              A systematic approach to understanding and improving productivity
            </p>
          </div>

          {/* Process Steps */}
          <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-6">
            {[
              { icon: Eye, title: 'OBSERVE', desc: 'Browser extension monitors active activity' },
              { icon: Brain, title: 'CLASSIFY', desc: 'Websites categorized by productivity' },
              { icon: BarChart3, title: 'ANALYZE', desc: 'Time, sessions, and patterns analyzed' },
              { icon: AlertTriangle, title: 'DETECT', desc: 'Conditions like distraction detected' },
              { icon: Bell, title: 'INTERVENE', desc: 'Timely alerts through extension' },
              { icon: TrendingUp, title: 'IMPROVE', desc: 'Analytics help understand patterns' },
            ].map((step, index) => (
              <div key={index} className="relative">
                <div className="bg-dark-surface border border-dark-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
                  <step.icon className="w-8 h-8 text-green-500 mb-4" />
                  <h3 className="font-semibold text-dark-text mb-2">{step.title}</h3>
                  <p className="text-sm text-dark-muted">{step.desc}</p>
                </div>
                {index < 5 && (
                  <ChevronRight className="w-6 h-6 text-dark-border absolute -right-3 top-1/2 transform -translate-y-1/2 hidden lg:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Features Section */}
      <section id="features" className="py-20 bg-dark-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Core Features</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Comprehensive tools for understanding and improving productivity
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: AlertTriangle,
                title: 'Distraction Alerts',
                desc: 'Detect excessive non-productive activity and notify when distraction thresholds are reached.',
                color: 'red',
              },
              {
                icon: Coffee,
                title: 'Break Reminders',
                desc: 'Detect extended productive work sessions and encourage users to take a short break.',
                color: 'amber',
              },
              {
                icon: PauseCircle,
                title: 'Inactivity Alerts',
                desc: 'Detect prolonged periods of inactivity and notify the user.',
                color: 'purple',
              },
              {
                icon: PlayCircle,
                title: 'Welcome Back',
                desc: 'Provide contextual welcome-back intervention when user resumes activity after confirmed long inactivity.',
                color: 'blue',
              },
              {
                icon: BarChart3,
                title: 'Productivity Analytics',
                desc: 'Track productive, non-productive, idle activity and focus-related metrics.',
                color: 'green',
              },
              {
                icon: Activity,
                title: 'Focus Score',
                desc: 'Simple metric representing productive vs active non-productive time.',
                color: 'blue',
              },
              {
                icon: Building2,
                title: 'Organization Management',
                desc: 'Support organization-based access and administrative management.',
                color: 'slate',
              },
              {
                icon: Users,
                title: 'Multi-tenant Architecture',
                desc: 'Keep organization data isolated between organizations.',
                color: 'slate',
              },
              {
                icon: Globe,
                title: 'Real-time Browser Monitoring',
                desc: 'Monitor browser activity through the Chrome extension.',
                color: 'green',
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="bg-dark-bg border border-dark-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <feature.icon
                  className={`w-8 h-8 mb-4 ${
                    feature.color === 'red'
                      ? 'text-red-500'
                      : feature.color === 'amber'
                      ? 'text-amber-500'
                      : feature.color === 'purple'
                      ? 'text-purple-500'
                      : feature.color === 'blue'
                      ? 'text-blue-500'
                      : feature.color === 'green'
                      ? 'text-green-500'
                      : 'text-dark-muted'
                  }`}
                />
                <h3 className="font-semibold text-dark-text mb-2">{feature.title}</h3>
                <p className="text-dark-muted text-sm">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Alert System Section */}
      <section className="py-20 bg-dark-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Real-time Intervention System</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Threshold-based alerts designed to avoid repeatedly interrupting users
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Coffee,
                title: 'Break Reminder',
                desc: 'Encourages a short break after extended productive work.',
                color: 'bg-amber-500/20 text-amber-500 border-amber-500/30',
              },
              {
                icon: AlertTriangle,
                title: 'Distraction Alert',
                desc: 'Helps the user recognize excessive distracting activity.',
                color: 'bg-red-500/20 text-red-500 border-red-500/30',
              },
              {
                icon: PauseCircle,
                title: 'Long Inactivity',
                desc: 'Alerts the user after a prolonged inactive period.',
                color: 'bg-purple-500/20 text-purple-500 border-purple-500/30',
              },
              {
                icon: PlayCircle,
                title: 'Welcome Back',
                desc: 'Appears when user resumes activity after confirmed long inactivity.',
                color: 'bg-blue-500/20 text-blue-500 border-blue-500/30',
              },
            ].map((alert, index) => (
              <div
                key={index}
                className={`bg-dark-surface border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow ${alert.color.split(' ')[2]}`}
              >
                <div className={`inline-flex p-3 rounded-lg ${alert.color} mb-4`}>
                  <alert.icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-dark-text mb-2">{alert.title}</h3>
                <p className="text-dark-muted text-sm">{alert.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Productivity Dashboard Section */}
      <section className="py-20 bg-dark-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Productivity Dashboard</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Comprehensive analytics to understand productivity over time
            </p>
          </div>

          <div className="bg-dark-bg rounded-2xl p-8 shadow-2xl">
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-dark-surface rounded-lg p-6">
                <p className="text-dark-muted text-sm mb-2">Today's Productivity</p>
                <p className="text-3xl font-bold text-dark-text">6h 32m</p>
                <p className="text-green-500 text-sm mt-2">+12% from yesterday</p>
              </div>
              <div className="bg-dark-surface rounded-lg p-6">
                <p className="text-dark-muted text-sm mb-2">Focus Score</p>
                <p className="text-3xl font-bold text-dark-text">78%</p>
                <p className="text-green-500 text-sm mt-2">+5% improvement</p>
              </div>
              <div className="bg-dark-surface rounded-lg p-6">
                <p className="text-dark-muted text-sm mb-2">Productive Time</p>
                <p className="text-3xl font-bold text-dark-text">4h 32m</p>
                <p className="text-dark-muted text-sm mt-2">68% of active time</p>
              </div>
              <div className="bg-dark-surface rounded-lg p-6">
                <p className="text-dark-muted text-sm mb-2">Non-productive Time</p>
                <p className="text-3xl font-bold text-dark-text">1h 15m</p>
                <p className="text-dark-muted text-sm mt-2">19% of active time</p>
              </div>
            </div>

            <div className="bg-dark-surface rounded-lg p-6">
              <h3 className="text-dark-text font-semibold mb-4">Productivity Trend</h3>
              <div className="h-48 flex items-end gap-2">
                {[65, 72, 68, 75, 78, 74, 80, 76, 82, 79, 85, 78].map((value, index) => (
                  <div
                    key={index}
                    className="flex-1 bg-green-600 rounded-t transition-all hover:bg-green-500"
                    style={{ height: `${value}%` }}
                  />
                ))}
              </div>
              <div className="flex justify-between mt-2 text-dark-muted text-xs">
                <span>Jan</span>
                <span>Feb</span>
                <span>Mar</span>
                <span>Apr</span>
                <span>May</span>
                <span>Jun</span>
                <span>Jul</span>
                <span>Aug</span>
                <span>Sep</span>
                <span>Oct</span>
                <span>Nov</span>
                <span>Dec</span>
              </div>
            </div>

            <p className="text-center text-dark-muted text-xs mt-4">
              * Dashboard visualization shows illustrative demo data
            </p>
          </div>
        </div>
      </section>

      {/* Organization Section */}
      <section className="py-20 bg-dark-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Organization & Admin Experience</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Manage teams and understand organizational productivity patterns
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h3 className="text-2xl font-semibold text-dark-text mb-6">
                Organizations can use FocusGuard AI to:
              </h3>
              <ul className="space-y-4">
                {[
                  'Create and manage an organization',
                  'Manage users and assign roles',
                  'View organizational productivity analytics',
                  'Maintain tenant isolation',
                  'Manage employee access',
                ].map((item, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-1" />
                    <span className="text-dark-muted">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-dark-surface border border-dark-border rounded-xl p-8 shadow-sm">
              <h4 className="font-semibold text-dark-text mb-6">Organization Access Flow</h4>
              <div className="space-y-4">
                {[
                  'Organization Request',
                  'Organization Approval/Creation',
                  'Admin Access',
                  'Employee Access',
                  'Browser Monitoring',
                  'Analytics',
                ].map((step, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-green-500/20 rounded-full flex items-center justify-center text-green-500 font-semibold text-sm">
                      {index + 1}
                    </div>
                    <span className="text-dark-muted">{step}</span>
                    {index < 5 && <ChevronRight className="w-5 h-5 text-dark-border" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack Section */}
      <section id="technology" className="py-20 bg-dark-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Technology Stack</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Built with modern, scalable technologies
            </p>
          </div>

          <div className="bg-dark-bg rounded-2xl p-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              {[
                { icon: Globe, label: 'Chrome Extension', tech: 'TypeScript, Chrome APIs' },
                { icon: Server, label: 'Backend API', tech: 'Python, FastAPI' },
                { icon: Lock, label: 'Authentication', tech: 'JWT, RBAC' },
                { icon: Database, label: 'Database', tech: 'PostgreSQL' },
                { icon: Code, label: 'Frontend', tech: 'React, TypeScript, Tailwind' },
              ].map((item, index) => (
                <div key={index} className="flex-1 text-center">
                  <div className="bg-dark-surface rounded-lg p-6 mb-4">
                    <item.icon className="w-8 h-8 text-green-500 mx-auto mb-2" />
                    <h3 className="text-dark-text font-semibold">{item.label}</h3>
                  </div>
                  <p className="text-dark-muted text-sm">{item.tech}</p>
                  {index < 4 && <ChevronRight className="w-6 h-6 text-dark-border mx-auto my-2 hidden md:block" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Section */}
      <section id="privacy" className="py-20 bg-dark-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Privacy & Security</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              Built with security and data protection in mind
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Building2,
                title: 'Organization-based Access',
                desc: 'Access is controlled through organization membership with role-based permissions.',
              },
              {
                icon: Lock,
                title: 'Authentication',
                desc: 'Secure JWT-based authentication with role-based access control.',
              },
              {
                icon: Users,
                title: 'Role-based Authorization',
                desc: 'Different access levels for employees, admins, and super admins.',
              },
              {
                icon: Database,
                title: 'Tenant Isolation',
                desc: 'Multi-tenant architecture ensures complete data separation between organizations.',
              },
              {
                icon: Server,
                title: 'Secure API Communication',
                desc: 'All API communication uses secure protocols and proper authentication.',
              },
              {
                icon: Shield,
                title: 'Controlled Access',
                desc: 'Analytics and data are only accessible to authorized organization members.',
              },
            ].map((item, index) => (
              <div
                key={index}
                className="bg-dark-surface border border-dark-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <item.icon className="w-8 h-8 text-green-500 mb-4" />
                <h3 className="font-semibold text-dark-text mb-2">{item.title}</h3>
                <p className="text-dark-muted text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Data Flow Section */}
      <section className="py-20 bg-dark-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Data Flow</h2>
            <p className="text-xl text-dark-muted max-w-3xl mx-auto">
              How data flows from browser activity to actionable insights
            </p>
          </div>

          <div className="bg-dark-bg rounded-2xl p-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              {[
                'Browser Activity',
                'Chrome Extension',
                'Session/Activity Tracking',
                'Productivity Classification',
                'Backend Sync',
                'Analytics Engine',
                'Organization/User Analytics',
                'Dashboard + Alerts',
              ].map((step, index) => (
                <div key={index} className="flex-1 text-center">
                  <div className="bg-dark-surface rounded-lg p-4 mb-2">
                    <p className="text-dark-text text-sm font-medium">{step}</p>
                  </div>
                  {index < 7 && <ChevronDown className="w-6 h-6 text-dark-border mx-auto my-2 md:hidden" />}
                  {index < 7 && <ChevronRight className="w-6 h-6 text-dark-border mx-auto my-2 hidden md:block" />}
                </div>
              ))}
            </div>
            <p className="text-center text-dark-muted text-sm mt-6">
              Alerts can be generated from activity evaluation while analytics are synchronized to the backend
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 bg-dark-bg">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-dark-text mb-4">Frequently Asked Questions</h2>
            <p className="text-xl text-dark-muted">
              Common questions about FocusGuard AI
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div key={index} className="bg-dark-surface border border-dark-border rounded-xl overflow-hidden">
                <button
                  onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-dark-bg transition-colors"
                >
                  <span className="font-semibold text-dark-text">{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-dark-border transition-transform ${
                      activeFaq === index ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {activeFaq === index && (
                  <div className="px-6 pb-4">
                    <p className="text-dark-muted">{faq.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 bg-dark-bg">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-dark-text mb-4">
            Ready to take control of your focus?
          </h2>
          <p className="text-xl text-dark-muted mb-8">
            Understand productivity, recognize distractions, and build better work habits with FocusGuard AI.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => navigate('/login')}
              className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
            >
              Login
            </button>
            <button
              onClick={() => setOrgRequestModalOpen(true)}
              className="px-8 py-3 border border-dark-border text-dark-text rounded-lg hover:bg-dark-surface transition-colors font-medium"
            >
              Request Organization Access
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-dark-bg text-dark-text py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-6 h-6 text-green-500" />
                <span className="text-lg font-bold">FocusGuard AI</span>
              </div>
              <p className="text-dark-muted text-sm">
                Browser-based productivity monitoring and analytics system.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Navigation</h4>
              <ul className="space-y-2 text-dark-muted text-sm">
                <li>
                  <a href="#hero" className="hover:text-dark-text transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-dark-text transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-dark-text transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#privacy" className="hover:text-dark-text transition-colors">
                    Privacy
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-dark-text transition-colors">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-dark-muted text-sm">
                <li>
                  <button onClick={() => navigate('/login')} className="hover:text-dark-text transition-colors">
                    Login
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setOrgRequestModalOpen(true)}
                    className="hover:text-dark-text transition-colors"
                  >
                    Request Organization Access
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-dark-muted text-sm">
                <li>
                  <a href="#" className="hover:text-dark-text transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-dark-text transition-colors">
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-dark-border pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-dark-muted text-sm">
              © {new Date().getFullYear()} FocusGuard AI. All rights reserved.
            </p>
            <div className="flex items-center gap-4 text-dark-muted text-sm">
              <a href="#" className="hover:text-dark-text transition-colors">
                Contact
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Organization Request Modal */}
      {orgRequestModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">Request Organization Access</h2>
              <button
                onClick={() => setOrgRequestModalOpen(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            {orgRequestSubmitted ? (
              <div className="p-8 text-center">
                <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Request Submitted</h3>
                <p className="text-gray-600 mb-6">
                  Your organization access request has been submitted. A super admin will review your request
                  and contact you at the email provided.
                </p>
                <button
                  onClick={() => setOrgRequestModalOpen(false)}
                  className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleOrgRequestSubmit} className="p-6 space-y-6">
                {submitError && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-800 text-sm">{submitError}</p>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Organization Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={orgRequestForm.organization_name}
                      onChange={(e) =>
                        setOrgRequestForm({ ...orgRequestForm, organization_name: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Acme Corporation"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Industry
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={orgRequestForm.industry}
                      onChange={(e) =>
                        setOrgRequestForm({ ...orgRequestForm, industry: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Technology"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Address
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={orgRequestForm.address}
                    onChange={(e) =>
                      setOrgRequestForm({ ...orgRequestForm, address: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="123 Main St, City, Country"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Timezone
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={orgRequestForm.timezone}
                    onChange={(e) =>
                      setOrgRequestForm({ ...orgRequestForm, timezone: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="UTC"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={orgRequestForm.requester_full_name}
                      onChange={(e) =>
                        setOrgRequestForm({ ...orgRequestForm, requester_full_name: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Your Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={orgRequestForm.requester_email}
                      onChange={(e) =>
                        setOrgRequestForm({ ...orgRequestForm, requester_email: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="john@company.com"
                    />
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-blue-900 mb-1">Important</p>
                      <p className="text-sm text-blue-800">
                        If your email is already associated with an existing organization, please use a different email address when requesting a new organization.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setOrgRequestModalOpen(false);
                      setSubmitError(null);
                    }}
                    disabled={isSubmitting}
                    className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Sending request...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LandingPage;
