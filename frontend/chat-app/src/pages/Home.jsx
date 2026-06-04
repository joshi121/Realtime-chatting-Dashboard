import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { socket } from '../utils/socket';
import AllChats from '../components/AllChats'
import { useNavigate } from "react-router-dom"

const Home = () => {
  const [conversations, setConversations] = useState([]);
  const [currentHost, setCurrentHost] = useState(null);
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState([]);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [todaysMessages, setTodaysMessages] = useState([]);

  const [selectedUser, setSelectedUser] = useState(null);
  const [messageText, setMessageText] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const storedHost = localStorage.getItem("host_user");
    if (!storedHost) {
      navigate("/login");
      return;
    }

    const parsedHost = JSON.parse(storedHost);
    setCurrentHost(parsedHost);
    setLoading(false);

    const fetchGlobalFeed = async () => {
      try {
        const response = await axios.get('http://localhost:3000/api/messages/allmessages', {
          withCredentials: true
        });
        setConversations(response.data);

        const usersRes = await axios.get('http://localhost:3000/api/messages/allloggedin', {
          withCredentials: true
        });
        setUsers(usersRes.data);

        const todaysRes = await axios.get('http://localhost:3000/api/messages/today', {
          withCredentials: true
        });
        setTodaysMessages(todaysRes.data);

      } catch (err) {
        console.error("Timeline data loading failed:", err);
      }
    };

    fetchGlobalFeed();

    socket.io.opts.query = {
      userId: parsedHost.id || parsedHost._id
    };
    socket.connect();

    socket.on('newMessage', (newMessage) => {
      setConversations((prev) => [newMessage, ...prev]);
      const isToday = new Date(newMessage.createdAt).toDateString() === new Date().toDateString();
      if (isToday) {
        setTodaysMessages((prev) => [...prev, newMessage]);
      }
    });

    socket.on('getOnlineUsers', (onlineIds) => {
      setOnlineUserIds(onlineIds);
    });

    return () => {
      socket.off('newMessage');
      socket.off('getOnlineUsers');
      socket.disconnect();
    };
  }, [navigate]);

  const handleSendMessage = async () => {
    if (!selectedUser || !messageText.trim()) return;

    try {
      const response = await axios.post(
        `http://localhost:3000/api/messages/sendmessage/${selectedUser._id}`,
        { message: messageText },
        { withCredentials: true }
      );
      const sentMessage = response.data.newMessage || response.data;
      setMessageText("");

      setConversations((prev) => [sentMessage, ...prev]);
      setTodaysMessages((prev) => [...prev, sentMessage]);
    } catch (err) {
      console.error("Message send nahi ho paya:", err);
    }
  };

  if (loading) {
    return (
      <div className='w-screen h-screen flex justify-center items-center bg-blue-50 text-blue-800 font-semibold'>
        Loading Chat Dashboard...
      </div>
    );
  }

  return (
    <div className='w-screen min-h-screen lg:h-screen flex flex-col justify-center items-center bg-blue-50 p-4 gap-3 overflow-y-auto lg:overflow-hidden'>
      <h1 className='font-bold text-xl text-blue-800 tracking-wider text-center'>Real-Time Chat Dashboard</h1>

      {/* Main Container Wrapper */}
      {/* FIXED MAIN CONTAINER WRAPPER */}
      <div className='w-full max-w-[1150px] lg:h-[550px] flex flex-col lg:flex-row gap-4 p-4 lg:p-6 bg-white rounded-xl shadow-lg text-black items-stretch min-w-0 overflow-hidden'>

        {/* Column 1: All Conversations (Global Feed) */}
        <AllChats
          conversations={conversations}
          currentUserId={currentHost?.id || currentHost?._id}
        />

        {/* Column 2: Today's Chat History */}
        <div className='w-full lg:w-[450px] lg:flex-shrink-0 h-[480px] bg-white rounded-lg p-4 flex flex-col border border-blue-200 min-w-0'>
          <h2 className='text-sm font-semibold text-blue-800 border-b border-blue-200 pb-2 mb-3 text-center'>
            Today's History (Live)
          </h2>

          <div className='flex gap-2 flex-1 overflow-hidden'>
            {/* RECEIVED */}
            <div className='flex-1 bg-blue-50 p-2 rounded overflow-y-auto border border-blue-200 flex flex-col gap-2 max-h-[400px]'>
              <span className='text-[10px] text-center font-bold text-blue-900 block mb-1 sticky top-0 bg-blue-50 py-1 z-10'>RECEIVED</span>
              {todaysMessages.filter(msg => (msg.senderId?._id || msg.senderId) !== (currentHost?.id || currentHost?._id)).length > 0 ? (
                todaysMessages
                  .filter(msg => (msg.senderId?._id || msg.senderId) !== (currentHost?.id || currentHost?._id))
                  .map(msg => (
                    <div key={msg._id} className='bg-blue-100 p-2 rounded text-[11px] border border-blue-200 shadow-sm break-words flex-shrink-0 '>
                      <span className='font-bold text-blue-900'>From {msg.senderId?.name || 'User'}:</span>
                      <span className="text-black ml-1">{msg.message}</span>
                      <span className='text-[9px] text-gray-600 block mt-1'>
                        {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  ))
              ) : (
                <p className='text-[10px] text-gray-400 text-center mt-4'>No messages received today</p>
              )}
            </div>

            {/* SENT */}
            <div className='flex-1 bg-gray-50 p-2 rounded overflow-y-auto border border-gray-200 flex flex-col gap-2 max-h-[400px]'>
              <span className='text-[10px] text-center font-bold text-gray-600 block mb-1 sticky top-0 bg-gray-50 py-1 z-10'>SENT</span>
              {todaysMessages.filter(msg => (msg.senderId?._id || msg.senderId) === (currentHost?.id || currentHost?._id)).length > 0 ? (
                todaysMessages
                  .filter(msg => (msg.senderId?._id || msg.senderId) === (currentHost?.id || currentHost?._id))
                  .map(msg => (
                    <div key={msg._id} className='bg-gray-100 p-2 rounded text-[11px] border border-gray-300 shadow-sm break-words flex-shrink-0'>
                      <span className='font-bold text-gray-700'>To {msg.receiverId?.name || 'User'}:</span>
                      <span className="text-black ml-1">{msg.message}</span>
                      <span className='text-[9px] text-gray-500 block mt-1'>
                        {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  ))
              ) : (
                <p className='text-[10px] text-gray-400 text-center mt-4'>No messages sent today</p>
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Registered Users & Text Box */}
        <div className='w-full lg:w-[300px] lg:flex-shrink-0 h-[480px] bg-white rounded-lg p-4 flex flex-col justify-between border border-blue-200 min-w-0'>
          <div className='flex flex-col gap-2 overflow-y-auto max-h-[340px]'>
            <h2 className='text-sm font-semibold text-blue-800 border-b border-blue-200 pb-2'>Registered Users- {currentHost?.name} (you)</h2>
            {users && users.length > 0 ? (
              users.map((user) => {
                const isSelected = selectedUser?._id === user._id;
                const isOnline = onlineUserIds.includes(String(user._id));
                return (
                  <div
                    key={user._id}
                    onClick={() => {
                      if (isSelected) {
                        setSelectedUser(null);
                      } else {
                        setSelectedUser(user);
                      }
                    }}
                    className={`flex justify-between items-center p-2 rounded text-xs cursor-pointer transition-all ${isSelected
                      ? 'bg-blue-600 text-white border border-blue-700 font-semibold shadow-sm'
                      : 'bg-blue-100 text-black hover:bg-blue-200 border border-transparent'
                      }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                      <span>{user.name} {isSelected && '(Selected)'}</span>
                    </div>
                    <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : 'bg-blue-600'}`}></span>
                  </div>
                );
              })
            ) : (
              <p className='text-xs text-gray-400 text-center mt-4'>No other users found</p>
            )}
          </div>

          <div className='flex flex-col gap-2 pt-2 border-t border-blue-200'>
            <input
              type='text'
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder={selectedUser ? `Type a message to ${selectedUser.name}...` : 'Select a user to chat...'}
              disabled={!selectedUser}
              className='w-full p-2 rounded bg-blue-50 text-xs border border-blue-200 focus:outline-none focus:border-blue-500 text-black placeholder:text-gray-500 disabled:opacity-50'
            />
            <button
              onClick={handleSendMessage}
              disabled={!selectedUser || !messageText.trim()}
              className='w-full bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold py-2 px-4 rounded transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed'
            >
              SEND
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Home;